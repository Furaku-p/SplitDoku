<?php
/**
 * SUDO-VERSE 9x9 — Versus Mode Short-Polling API (gameedukasi.com)
 * Supports: Create & Play + Race (1v1 rooms with authoritative server results)
 * Table prefix: 5025241164_
 * Unix epoch columns: created_ts, updated_ts, last_seen_ts (INT UNSIGNED)
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/../../core/game_db_connect.php';

function sendJson(array $payload, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sendError(string $message, int $code = 400): void
{
    sendJson(['ok' => false, 'error' => $message], $code);
}

// Fast health check for online detection
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['ping'])) {
    sendJson(['ok' => true, 'online' => true, 'serverTime' => time()]);
}

$rawBody = file_get_contents('php://input');
$input = is_string($rawBody) && $rawBody !== '' ? json_decode($rawBody, true) : [];
if (!is_array($input)) {
    sendError('Invalid JSON request payload.', 400);
}

$action = isset($input['action']) && is_string($input['action']) ? trim($input['action']) : '';

if ($action === 'ping') {
    sendJson(['ok' => true, 'online' => true, 'serverTime' => time()]);
}

function ensureTablesExist(): void
{
    try {
        GameDB::query(
            "CREATE TABLE IF NOT EXISTS 5025241164_sudoverse_rooms (
                id INT AUTO_INCREMENT PRIMARY KEY,
                room_code VARCHAR(12) NOT NULL UNIQUE,
                mode VARCHAR(20) NOT NULL,
                status VARCHAR(20) NOT NULL DEFAULT 'waiting',
                config_json LONGTEXT NOT NULL,
                boards_json LONGTEXT NULL,
                winner_slot TINYINT NULL,
                win_reason VARCHAR(64) NULL,
                created_ts INT UNSIGNED NOT NULL,
                updated_ts INT UNSIGNED NOT NULL,
                INDEX idx_updated_ts (updated_ts)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            []
        );

        GameDB::query(
            "CREATE TABLE IF NOT EXISTS 5025241164_sudoverse_players (
                id INT AUTO_INCREMENT PRIMARY KEY,
                room_code VARCHAR(12) NOT NULL,
                player_slot TINYINT NOT NULL,
                player_token VARCHAR(64) NOT NULL,
                player_name VARCHAR(32) NOT NULL,
                is_ready TINYINT(1) NOT NULL DEFAULT 0,
                custom_board_json LONGTEXT NULL,
                board_submitted TINYINT(1) NOT NULL DEFAULT 0,
                current_board_idx TINYINT NOT NULL DEFAULT 0,
                filled_count SMALLINT NOT NULL DEFAULT 0,
                hearts_left TINYINT NOT NULL DEFAULT 5,
                max_streak SMALLINT NOT NULL DEFAULT 0,
                finish_time_ms INT NULL,
                is_finished TINYINT(1) NOT NULL DEFAULT 0,
                is_eliminated TINYINT(1) NOT NULL DEFAULT 0,
                last_seen_ts INT UNSIGNED NOT NULL,
                UNIQUE KEY uniq_room_slot (room_code, player_slot),
                INDEX idx_room_code (room_code)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            []
        );
    } catch (Throwable $ignored) {
        // Tables may already be provisioned by hosting SQL Console.
    }
}

function normalizeRoomCode(string $raw): string
{
    $clean = strtoupper(trim($raw));
    $clean = preg_replace('/[^A-Z0-9-]/', '', $clean);
    if ($clean === null) {
        return '';
    }
    if (preg_match('/^\d{4}$/', $clean) === 1) {
        return 'SV-' . $clean;
    }
    if (preg_match('/^SV(\d{4})$/', $clean, $m) === 1) {
        return 'SV-' . $m[1];
    }
    return substr($clean, 0, 12);
}

function sanitizePlayerName($raw, string $fallback): string
{
    if (!is_string($raw)) {
        return $fallback;
    }
    $trimmed = trim(preg_replace('/\s+/', ' ', $raw) ?? '');
    if ($trimmed === '') {
        return $fallback;
    }
    return mb_substr($trimmed, 0, 24);
}

function normalizeConfig(string $mode, array $rawConfig): array
{
    if ($mode === 'create_play') {
        return [
            'boardCount' => 1,
            'maxHearts' => 5,
            'variantPool' => 'all',
            'buildSeconds' => 240,
        ];
    }

    $boardCount = isset($rawConfig['boardCount']) ? (int)$rawConfig['boardCount'] : 3;
    if ($boardCount < 1) {
        $boardCount = 1;
    }
    if ($boardCount > 5) {
        $boardCount = 5;
    }

    $heartsRaw = isset($rawConfig['maxHearts']) ? (int)$rawConfig['maxHearts'] : 5;
    $maxHearts = in_array($heartsRaw, [3, 5, 10], true) ? $heartsRaw : 5;

    $poolRaw = isset($rawConfig['variantPool']) && is_string($rawConfig['variantPool'])
        ? $rawConfig['variantPool']
        : 'classic';
    $variantPool = in_array($poolRaw, ['classic', 'single', 'hybrid'], true)
        ? $poolRaw
        : 'classic';

    return [
        'boardCount' => $boardCount,
        'maxHearts' => $maxHearts,
        'variantPool' => $variantPool,
    ];
}

function generateUniqueRoomCode(): string
{
    for ($attempt = 0; $attempt < 25; $attempt++) {
        $code = 'SV-' . random_int(1000, 9999);
        $existing = GameDB::fetch(
            'SELECT id FROM 5025241164_sudoverse_rooms WHERE room_code = ?',
            [$code]
        );
        if (!$existing) {
            return $code;
        }
    }
    return 'SV-' . substr(strtoupper(bin2hex(random_bytes(3))), 0, 4);
}

function fetchRoomAndPlayers(string $roomCode): array
{
    $room = GameDB::fetch(
        'SELECT id, room_code, mode, status, config_json, boards_json, winner_slot, win_reason, created_ts, updated_ts
         FROM 5025241164_sudoverse_rooms
         WHERE room_code = ?',
        [$roomCode]
    );
    if (!$room) {
        return [null, []];
    }
    $players = GameDB::fetchAll(
        'SELECT id, room_code, player_slot, player_token, player_name, is_ready, custom_board_json,
                board_submitted, current_board_idx, filled_count, hearts_left, max_streak,
                finish_time_ms, is_finished, is_eliminated, last_seen_ts
         FROM 5025241164_sudoverse_players
         WHERE room_code = ?
         ORDER BY player_slot ASC',
        [$roomCode]
    );
    return [$room, is_array($players) ? $players : []];
}

function authenticatePlayer(string $roomCode, string $token): array
{
    if ($roomCode === '' || $token === '') {
        sendError('Missing room code or player token.', 401);
    }
    [$room, $players] = fetchRoomAndPlayers($roomCode);
    if (!$room) {
        sendError('Room not found or expired.', 404);
    }
    $caller = null;
    foreach ($players as $p) {
        if (isset($p['player_token']) && hash_equals((string)$p['player_token'], $token)) {
            $caller = $p;
            break;
        }
    }
    if (!$caller) {
        sendError('Invalid player session token.', 403);
    }
    return [$room, $players, $caller];
}

function validateBoardObject($board): ?array
{
    if (!is_array($board)) {
        return null;
    }
    $givens = isset($board['givens']) && is_string($board['givens']) ? trim($board['givens']) : '';
    $solution = isset($board['solution']) && is_string($board['solution']) ? trim($board['solution']) : '';
    if (preg_match('/^[0-9]{81}$/', $givens) !== 1) {
        return null;
    }
    if (preg_match('/^[1-9]{81}$/', $solution) !== 1) {
        return null;
    }
    $title = isset($board['title']) && is_string($board['title'])
        ? mb_substr(trim($board['title']), 0, 64)
        : 'Custom Duel Board';
    $tags = isset($board['tags']) && is_array($board['tags'])
        ? array_values(array_slice(array_filter($board['tags'], 'is_string'), 0, 12))
        : ['classic'];
    $variants = isset($board['variants']) && is_array($board['variants'])
        ? $board['variants']
        : [];

    return [
        'id' => isset($board['id']) && is_string($board['id']) ? substr($board['id'], 0, 64) : ('vs-' . bin2hex(random_bytes(4))),
        'title' => $title !== '' ? $title : 'Custom Duel Board',
        'difficulty' => isset($board['difficulty']) && is_string($board['difficulty']) ? substr($board['difficulty'], 0, 24) : 'Versus',
        'estTime' => isset($board['estTime']) && is_string($board['estTime']) ? substr($board['estTime'], 0, 24) : 'Versus',
        'tags' => count($tags) > 0 ? $tags : ['classic'],
        'givens' => $givens,
        'solution' => $solution,
        'variants' => $variants,
    ];
}

function buildStateResponse(array $room, array $players, int $callerSlot, ?string $includeToken = null): array
{
    $config = json_decode((string)($room['config_json'] ?? '{}'), true);
    if (!is_array($config)) {
        $config = normalizeConfig((string)$room['mode'], []);
    }

    $status = (string)$room['status'];
    $boards = null;
    if (($status === 'playing' || $status === 'finished') && !empty($room['boards_json'])) {
        $decodedBoards = json_decode((string)$room['boards_json'], true);
        if (is_array($decodedBoards)) {
            $boards = $decodedBoards;
        }
    }

    $formattedPlayers = [];
    foreach ($players as $p) {
        $slot = (int)$p['player_slot'];
        $exposeCustomBoard = ($slot === $callerSlot) || ($status === 'playing' || $status === 'finished');
        $customBoard = null;
        if ($exposeCustomBoard && !empty($p['custom_board_json'])) {
            $decoded = json_decode((string)$p['custom_board_json'], true);
            if (is_array($decoded)) {
                $customBoard = $decoded;
            }
        }
        $formattedPlayers[] = [
            'playerSlot' => $slot,
            'playerName' => (string)$p['player_name'],
            'isReady' => ((int)$p['is_ready']) === 1,
            'boardSubmitted' => ((int)$p['board_submitted']) === 1,
            'customBoard' => $customBoard,
            'currentBoardIdx' => (int)$p['current_board_idx'],
            'filledCount' => (int)$p['filled_count'],
            'heartsLeft' => (int)$p['hearts_left'],
            'maxStreak' => (int)$p['max_streak'],
            'finishTimeMs' => $p['finish_time_ms'] !== null ? (int)$p['finish_time_ms'] : null,
            'isFinished' => ((int)$p['is_finished']) === 1,
            'isEliminated' => ((int)$p['is_eliminated']) === 1,
            'lastSeenTs' => (int)$p['last_seen_ts'],
        ];
    }

    $payload = [
        'ok' => true,
        'serverTime' => time(),
        'playerSlot' => $callerSlot,
        'room' => [
            'roomCode' => (string)$room['room_code'],
            'mode' => (string)$room['mode'],
            'status' => $status,
            'config' => $config,
            'boards' => $boards,
            'winnerSlot' => $room['winner_slot'] !== null ? (int)$room['winner_slot'] : null,
            'winReason' => $room['win_reason'] !== null ? (string)$room['win_reason'] : null,
            'createdTs' => (int)$room['created_ts'],
            'updatedTs' => (int)$room['updated_ts'],
        ],
        'players' => $formattedPlayers,
    ];

    if ($includeToken !== null) {
        $payload['playerToken'] = $includeToken;
    }

    return $payload;
}

function decideWinner(string $mode, array $players): ?array
{
    if (count($players) < 2) {
        return null;
    }
    $p1 = null;
    $p2 = null;
    foreach ($players as $p) {
        if ((int)$p['player_slot'] === 1) {
            $p1 = $p;
        } elseif ((int)$p['player_slot'] === 2) {
            $p2 = $p;
        }
    }
    if (!$p1 || !$p2) {
        return null;
    }

    $p1Fin = ((int)$p1['is_finished']) === 1;
    $p2Fin = ((int)$p2['is_finished']) === 1;
    $p1Elim = ((int)$p1['is_eliminated']) === 1;
    $p2Elim = ((int)$p2['is_eliminated']) === 1;

    if ($mode === 'create_play') {
        // 1. Finishing while opponent is eliminated wins immediately
        if ($p1Fin && $p2Elim) {
            return ['winnerSlot' => 1, 'winReason' => 'opponent_eliminated'];
        }
        if ($p2Fin && $p1Elim) {
            return ['winnerSlot' => 2, 'winReason' => 'opponent_eliminated'];
        }

        // 2. Both eliminated -> higher filled progress, then max streak, else draw
        if ($p1Elim && $p2Elim) {
            $f1 = (int)$p1['filled_count'];
            $f2 = (int)$p2['filled_count'];
            if ($f1 !== $f2) {
                return ['winnerSlot' => $f1 > $f2 ? 1 : 2, 'winReason' => 'higher_progress'];
            }
            $s1 = (int)$p1['max_streak'];
            $s2 = (int)$p2['max_streak'];
            if ($s1 !== $s2) {
                return ['winnerSlot' => $s1 > $s2 ? 1 : 2, 'winReason' => 'higher_streak'];
            }
            return ['winnerSlot' => 0, 'winReason' => 'both_eliminated_draw'];
        }

        // 3. Both finished -> exact 3-tier tie-breaker:
        //    1st: Most hearts_left
        //    2nd: Fastest finish_time_ms
        //    3rd: Highest max_streak
        if ($p1Fin && $p2Fin) {
            $h1 = (int)$p1['hearts_left'];
            $h2 = (int)$p2['hearts_left'];
            if ($h1 !== $h2) {
                return ['winnerSlot' => $h1 > $h2 ? 1 : 2, 'winReason' => 'more_hearts'];
            }

            $t1 = $p1['finish_time_ms'] !== null ? (int)$p1['finish_time_ms'] : PHP_INT_MAX;
            $t2 = $p2['finish_time_ms'] !== null ? (int)$p2['finish_time_ms'] : PHP_INT_MAX;
            if ($t1 !== $t2) {
                return ['winnerSlot' => $t1 < $t2 ? 1 : 2, 'winReason' => 'faster_time'];
            }

            $s1 = (int)$p1['max_streak'];
            $s2 = (int)$p2['max_streak'];
            if ($s1 !== $s2) {
                return ['winnerSlot' => $s1 > $s2 ? 1 : 2, 'winReason' => 'higher_streak'];
            }

            return ['winnerSlot' => 0, 'winReason' => 'draw'];
        }

        return null;
    }

    // Mode B: race
    if ($p1Fin && $p2Fin) {
        $t1 = $p1['finish_time_ms'] !== null ? (int)$p1['finish_time_ms'] : PHP_INT_MAX;
        $t2 = $p2['finish_time_ms'] !== null ? (int)$p2['finish_time_ms'] : PHP_INT_MAX;
        if ($t1 !== $t2) {
            return ['winnerSlot' => $t1 < $t2 ? 1 : 2, 'winReason' => 'first_to_finish'];
        }
        $h1 = (int)$p1['hearts_left'];
        $h2 = (int)$p2['hearts_left'];
        if ($h1 !== $h2) {
            return ['winnerSlot' => $h1 > $h2 ? 1 : 2, 'winReason' => 'more_hearts'];
        }
        $s1 = (int)$p1['max_streak'];
        $s2 = (int)$p2['max_streak'];
        if ($s1 !== $s2) {
            return ['winnerSlot' => $s1 > $s2 ? 1 : 2, 'winReason' => 'higher_streak'];
        }
        return ['winnerSlot' => 0, 'winReason' => 'draw'];
    }

    if ($p1Fin) {
        return ['winnerSlot' => 1, 'winReason' => 'first_to_finish'];
    }
    if ($p2Fin) {
        return ['winnerSlot' => 2, 'winReason' => 'first_to_finish'];
    }

    if ($p1Elim && $p2Elim) {
        $prog1 = ((int)$p1['current_board_idx']) * 81 + (int)$p1['filled_count'];
        $prog2 = ((int)$p2['current_board_idx']) * 81 + (int)$p2['filled_count'];
        if ($prog1 !== $prog2) {
            return ['winnerSlot' => $prog1 > $prog2 ? 1 : 2, 'winReason' => 'higher_progress'];
        }
        $s1 = (int)$p1['max_streak'];
        $s2 = (int)$p2['max_streak'];
        if ($s1 !== $s2) {
            return ['winnerSlot' => $s1 > $s2 ? 1 : 2, 'winReason' => 'higher_streak'];
        }
        return ['winnerSlot' => 0, 'winReason' => 'both_eliminated_draw'];
    }

    return null;
}

try {
    $nowTs = time();

    switch ($action) {
        case 'create_room': {
            ensureTablesExist();

            // Auto-cleanup rooms older than 3 hours (10800 seconds) and orphaned player records
            $cutoff = $nowTs - 10800;
            GameDB::query(
                'DELETE FROM 5025241164_sudoverse_rooms WHERE updated_ts < ?',
                [$cutoff]
            );
            GameDB::query(
                'DELETE p FROM 5025241164_sudoverse_players p
                 LEFT JOIN 5025241164_sudoverse_rooms r ON p.room_code = r.room_code
                 WHERE r.room_code IS NULL',
                []
            );

            $mode = isset($input['mode']) && is_string($input['mode']) ? trim($input['mode']) : '';
            if (!in_array($mode, ['create_play', 'race'], true)) {
                sendError('Invalid Versus mode. Choose create_play or race.', 400);
            }

            $playerName = sanitizePlayerName($input['playerName'] ?? '', 'Player 1');
            $rawConfig = isset($input['config']) && is_array($input['config']) ? $input['config'] : [];
            $config = normalizeConfig($mode, $rawConfig);
            $roomCode = generateUniqueRoomCode();
            $token = bin2hex(random_bytes(16));

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_rooms
                    (room_code, mode, status, config_json, boards_json, winner_slot, win_reason, created_ts, updated_ts)
                 VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?, ?)',
                [$roomCode, $mode, 'waiting', json_encode($config), $nowTs, $nowTs]
            );

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_players
                    (room_code, player_slot, player_token, player_name, is_ready, hearts_left, last_seen_ts)
                 VALUES (?, 1, ?, ?, 0, ?, ?)',
                [$roomCode, $token, $playerName, $config['maxHearts'], $nowTs]
            );

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            sendJson(buildStateResponse($room, $players, 1, $token));
            break;
        }

        case 'join_room': {
            ensureTablesExist();
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            if ($roomCode === '') {
                sendError('Please enter a valid room code (e.g. SV-4921).', 400);
            }

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            if (!$room) {
                sendError('Room not found. Double-check the code or create a new room.', 404);
            }
            if ((string)$room['status'] !== 'waiting') {
                sendError('This match has already started.', 409);
            }
            if (count($players) >= 2) {
                sendError('This room is already full (2/2 players).', 409);
            }

            $config = json_decode((string)$room['config_json'], true);
            $maxHearts = is_array($config) && isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5;
            $playerName = sanitizePlayerName($input['playerName'] ?? '', 'Player 2');
            $token = bin2hex(random_bytes(16));

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_players
                    (room_code, player_slot, player_token, player_name, is_ready, hearts_left, last_seen_ts)
                 VALUES (?, 2, ?, ?, 0, ?, ?)',
                [$roomCode, $token, $playerName, $maxHearts, $nowTs]
            );
            GameDB::query(
                'UPDATE 5025241164_sudoverse_rooms SET updated_ts = ? WHERE room_code = ?',
                [$nowTs, $roomCode]
            );

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            sendJson(buildStateResponse($room, $players, 2, $token));
            break;
        }

        case 'update_config': {
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            $token = (string)($input['playerToken'] ?? '');
            [$room, $players, $caller] = authenticatePlayer($roomCode, $token);

            if ((int)$caller['player_slot'] !== 1) {
                sendError('Only the Host (Player 1) can change match settings.', 403);
            }
            if ((string)$room['status'] !== 'waiting') {
                sendError('Match settings can only be changed in the waiting lobby.', 409);
            }

            $rawConfig = isset($input['config']) && is_array($input['config']) ? $input['config'] : [];
            $config = normalizeConfig((string)$room['mode'], $rawConfig);

            GameDB::query(
                'UPDATE 5025241164_sudoverse_rooms SET config_json = ?, updated_ts = ? WHERE room_code = ?',
                [json_encode($config), $nowTs, $roomCode]
            );
            GameDB::query(
                'UPDATE 5025241164_sudoverse_players SET hearts_left = ? WHERE room_code = ?',
                [$config['maxHearts'], $roomCode]
            );
            GameDB::query(
                'UPDATE 5025241164_sudoverse_players SET is_ready = 0 WHERE room_code = ? AND player_slot = 2',
                [$roomCode]
            );

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            sendJson(buildStateResponse($room, $players, 1));
            break;
        }

        case 'toggle_ready': {
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            $token = (string)($input['playerToken'] ?? '');
            [$room, $players, $caller] = authenticatePlayer($roomCode, $token);

            if ((string)$room['status'] !== 'waiting') {
                sendError('Match has already started.', 409);
            }

            $nextReady = ((int)$caller['is_ready']) === 1 ? 0 : 1;
            GameDB::query(
                'UPDATE 5025241164_sudoverse_players SET is_ready = ?, last_seen_ts = ? WHERE id = ?',
                [$nextReady, $nowTs, (int)$caller['id']]
            );
            GameDB::query(
                'UPDATE 5025241164_sudoverse_rooms SET updated_ts = ? WHERE room_code = ?',
                [$nowTs, $roomCode]
            );

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            sendJson(buildStateResponse($room, $players, (int)$caller['player_slot']));
            break;
        }

        case 'start_match': {
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            $token = (string)($input['playerToken'] ?? '');
            [$room, $players, $caller] = authenticatePlayer($roomCode, $token);

            if ((int)$caller['player_slot'] !== 1) {
                sendError('Only the Host (Player 1) can start the match.', 403);
            }
            if ((string)$room['status'] !== 'waiting') {
                sendError('Match has already started.', 409);
            }
            if (count($players) < 2) {
                sendError('Waiting for Player 2 to join the room.', 409);
            }
            foreach ($players as $p) {
                if (((int)$p['is_ready']) !== 1) {
                    sendError('Both players must click Ready before starting.', 409);
                }
            }

            $mode = (string)$room['mode'];
            $config = json_decode((string)$room['config_json'], true);
            if (!is_array($config)) {
                $config = normalizeConfig($mode, []);
            }

            if ($mode === 'create_play') {
                $config['buildStartedTs'] = $nowTs;
                $config['buildSeconds'] = 240;
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms
                     SET status = ?, config_json = ?, boards_json = NULL, winner_slot = NULL, win_reason = NULL, updated_ts = ?
                     WHERE room_code = ?',
                    ['building', json_encode($config), $nowTs, $roomCode]
                );
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players
                     SET custom_board_json = NULL, board_submitted = 0, current_board_idx = 0,
                         filled_count = 0, hearts_left = 5, max_streak = 0, finish_time_ms = NULL,
                         is_finished = 0, is_eliminated = 0, last_seen_ts = ?
                     WHERE room_code = ?',
                    [$nowTs, $roomCode]
                );
            } else {
                $rawBoards = isset($input['boards']) && is_array($input['boards']) ? $input['boards'] : [];
                $expectedCount = isset($config['boardCount']) ? (int)$config['boardCount'] : 3;
                if (count($rawBoards) < 1 || count($rawBoards) > 5 || count($rawBoards) !== $expectedCount) {
                    sendError('Invalid board pack for Race mode.', 400);
                }
                $cleanBoards = [];
                foreach ($rawBoards as $b) {
                    $valid = validateBoardObject($b);
                    if (!$valid) {
                        sendError('One or more generated Race boards are invalid.', 400);
                    }
                    $cleanBoards[] = $valid;
                }
                $maxHearts = isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5;
                $config['matchStartedTs'] = $nowTs;

                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms
                     SET status = ?, config_json = ?, boards_json = ?, winner_slot = NULL, win_reason = NULL, updated_ts = ?
                     WHERE room_code = ?',
                    ['playing', json_encode($config), json_encode($cleanBoards), $nowTs, $roomCode]
                );
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players
                     SET current_board_idx = 0, filled_count = 0, hearts_left = ?, max_streak = 0,
                         finish_time_ms = NULL, is_finished = 0, is_eliminated = 0, last_seen_ts = ?
                     WHERE room_code = ?',
                    [$maxHearts, $nowTs, $roomCode]
                );
            }

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            sendJson(buildStateResponse($room, $players, 1));
            break;
        }

        case 'submit_custom_board': {
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            $token = (string)($input['playerToken'] ?? '');
            [$room, $players, $caller] = authenticatePlayer($roomCode, $token);

            if ((string)$room['mode'] !== 'create_play') {
                sendError('Custom board submission is only for Create & Play mode.', 400);
            }
            if ((string)$room['status'] !== 'building') {
                sendError('Building phase is no longer active.', 409);
            }

            $validBoard = validateBoardObject($input['board'] ?? null);
            if (!$validBoard) {
                sendError('Submitted custom board must contain a valid 81-cell grid and unique solution.', 400);
            }

            GameDB::query(
                'UPDATE 5025241164_sudoverse_players
                 SET custom_board_json = ?, board_submitted = 1, last_seen_ts = ?
                 WHERE id = ?',
                [json_encode($validBoard), $nowTs, (int)$caller['id']]
            );

            [$room, $players] = fetchRoomAndPlayers($roomCode);
            $bothSubmitted = count($players) === 2
                && ((int)$players[0]['board_submitted']) === 1
                && ((int)$players[1]['board_submitted']) === 1;

            if ($bothSubmitted) {
                $config = json_decode((string)$room['config_json'], true);
                if (!is_array($config)) {
                    $config = normalizeConfig('create_play', []);
                }
                $config['matchStartedTs'] = $nowTs;
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms
                     SET status = ?, config_json = ?, updated_ts = ?
                     WHERE room_code = ?',
                    ['playing', json_encode($config), $nowTs, $roomCode]
                );
                [$room, $players] = fetchRoomAndPlayers($roomCode);
            } else {
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms SET updated_ts = ? WHERE room_code = ?',
                    [$nowTs, $roomCode]
                );
            }

            sendJson(buildStateResponse($room, $players, (int)$caller['player_slot']));
            break;
        }

        case 'sync_progress': {
            $roomCode = normalizeRoomCode((string)($input['roomCode'] ?? ''));
            $token = (string)($input['playerToken'] ?? '');
            [$room, $players, $caller] = authenticatePlayer($roomCode, $token);

            $status = (string)$room['status'];
            $hasProgressPayload = isset($input['filledCount'])
                || isset($input['heartsLeft'])
                || isset($input['currentBoardIdx'])
                || isset($input['isFinished'])
                || isset($input['isEliminated']);

            if ($status === 'playing' && $hasProgressPayload) {
                $config = json_decode((string)$room['config_json'], true);
                $maxHearts = is_array($config) && isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5;
                $boardCount = is_array($config) && isset($config['boardCount']) ? (int)$config['boardCount'] : 1;

                $alreadyFinished = ((int)$caller['is_finished']) === 1;
                $alreadyEliminated = ((int)$caller['is_eliminated']) === 1;

                $nextBoardIdx = isset($input['currentBoardIdx']) ? (int)$input['currentBoardIdx'] : (int)$caller['current_board_idx'];
                $nextBoardIdx = max(0, min($boardCount, $nextBoardIdx));

                $nextFilled = isset($input['filledCount']) ? (int)$input['filledCount'] : (int)$caller['filled_count'];
                $nextFilled = max(0, min(81, $nextFilled));

                $nextHearts = isset($input['heartsLeft']) ? (int)$input['heartsLeft'] : (int)$caller['hearts_left'];
                $nextHearts = max(0, min($maxHearts, $nextHearts));

                $nextMaxStreak = isset($input['maxStreak']) ? (int)$input['maxStreak'] : (int)$caller['max_streak'];
                $nextMaxStreak = max((int)$caller['max_streak'], min(81 * max(1, $boardCount), $nextMaxStreak));

                $incomingFinished = !empty($input['isFinished']);
                $incomingEliminated = !empty($input['isEliminated']) || $nextHearts <= 0;

                if ($alreadyFinished) {
                    $nextFinished = 1;
                    $nextEliminated = 0;
                    $nextFinishTime = $caller['finish_time_ms'] !== null ? (int)$caller['finish_time_ms'] : null;
                } elseif ($alreadyEliminated) {
                    $nextFinished = 0;
                    $nextEliminated = 1;
                    $nextHearts = 0;
                    $nextFinishTime = null;
                } else {
                    $nextFinished = $incomingFinished ? 1 : 0;
                    $nextEliminated = (!$incomingFinished && $incomingEliminated) ? 1 : 0;
                    if ($nextEliminated === 1) {
                        $nextHearts = 0;
                    }
                    $nextFinishTime = null;
                    if ($nextFinished === 1) {
                        $rawTime = isset($input['finishTimeMs']) ? (int)$input['finishTimeMs'] : 0;
                        $nextFinishTime = max(1, $rawTime);
                    }
                }

                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players
                     SET current_board_idx = ?, filled_count = ?, hearts_left = ?, max_streak = ?,
                         finish_time_ms = ?, is_finished = ?, is_eliminated = ?, last_seen_ts = ?
                     WHERE id = ?',
                    [
                        $nextBoardIdx,
                        $nextFilled,
                        $nextHearts,
                        $nextMaxStreak,
                        $nextFinishTime,
                        $nextFinished,
                        $nextEliminated,
                        $nowTs,
                        (int)$caller['id'],
                    ]
                );

                [$room, $players] = fetchRoomAndPlayers($roomCode);
                $verdict = decideWinner((string)$room['mode'], $players);
                if ($verdict !== null) {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms
                         SET status = ?, winner_slot = ?, win_reason = ?, updated_ts = ?
                         WHERE room_code = ?',
                        ['finished', $verdict['winnerSlot'], $verdict['winReason'], $nowTs, $roomCode]
                    );
                    [$room, $players] = fetchRoomAndPlayers($roomCode);
                } else {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms SET updated_ts = ? WHERE room_code = ?',
                        [$nowTs, $roomCode]
                    );
                }
            } else {
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players SET last_seen_ts = ? WHERE id = ?',
                    [$nowTs, (int)$caller['id']]
                );
                [$room, $players] = fetchRoomAndPlayers($roomCode);
            }

            sendJson(buildStateResponse($room, $players, (int)$caller['player_slot']));
            break;
        }

        default:
            sendError('Unknown API action.', 400);
    }
} catch (Throwable $err) {
    sendError('Server error processing request.', 500);
}
