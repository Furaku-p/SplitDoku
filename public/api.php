<?php
/**
 * SUDO-VERSE 9x9 — Unified Backend API (gameedukasi.com)
 * Supports:
 *  - Account Auth (register, login, get_profile) on 5025241164_sudoverse_users
 *  - Solo & Global Leaderboards (submit_score, get_level_leaderboard, get_global_leaderboard) on 5025241164_sudoverse_scores
 *  - Versus 1v1 Short-Polling (Create & Play + Race) on 5025241164_sudoverse_rooms & 5025241164_sudoverse_players
 * Table prefix: 5025241164_
 * Unix epoch columns: created_ts, updated_ts, last_seen_ts, last_login_ts (INT UNSIGNED)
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
            "CREATE TABLE IF NOT EXISTS 5025241164_sudoverse_users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(32) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                total_stars INT UNSIGNED NOT NULL DEFAULT 0,
                levels_cleared INT UNSIGNED NOT NULL DEFAULT 0,
                best_endless_score INT UNSIGNED NOT NULL DEFAULT 0,
                vs_wins INT UNSIGNED NOT NULL DEFAULT 0,
                created_ts INT UNSIGNED NOT NULL,
                last_login_ts INT UNSIGNED NOT NULL,
                INDEX idx_total_stars (total_stars, levels_cleared),
                INDEX idx_endless_score (best_endless_score),
                INDEX idx_vs_wins (vs_wins)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            []
        );

        GameDB::query(
            "CREATE TABLE IF NOT EXISTS 5025241164_sudoverse_scores (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                username VARCHAR(32) NOT NULL,
                variant_id VARCHAR(32) NOT NULL,
                level_id VARCHAR(64) NOT NULL,
                stars TINYINT UNSIGNED NOT NULL DEFAULT 0,
                best_time_ms INT UNSIGNED NOT NULL,
                hearts_left TINYINT UNSIGNED NOT NULL DEFAULT 0,
                updated_ts INT UNSIGNED NOT NULL,
                UNIQUE KEY uniq_user_level (user_id, level_id),
                INDEX idx_level_rank (level_id, stars DESC, best_time_ms ASC)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            []
        );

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

/* -------------------------------------------------------------------------- */
/* ACCOUNT AUTH & LEADERBOARD HELPERS                                         */
/* -------------------------------------------------------------------------- */

function sanitizeUsername($raw): string
{
    if (!is_string($raw)) {
        return '';
    }
    $trimmed = trim($raw);
    if (preg_match('/^[A-Za-z0-9_.-]{3,24}$/', $trimmed) !== 1) {
        return '';
    }
    return $trimmed;
}

function makeAuthToken(array $userRow): string
{
    $uid = (int)$userRow['id'];
    $uname = (string)$userRow['username'];
    $created = (int)$userRow['created_ts'];
    $secret = (string)$userRow['password_hash'];
    $sig = hash_hmac('sha256', $uid . ':' . $uname . ':' . $created, $secret);
    return $uid . '.' . $sig;
}

function formatUserProfile(array $u): array
{
    return [
        'id' => (int)$u['id'],
        'username' => (string)$u['username'],
        'totalStars' => (int)$u['total_stars'],
        'levelsCleared' => (int)$u['levels_cleared'],
        'bestEndlessScore' => (int)$u['best_endless_score'],
        'vsWins' => (int)$u['vs_wins'],
        'createdTs' => (int)$u['created_ts'],
        'lastLoginTs' => (int)$u['last_login_ts'],
    ];
}

function authenticateUserOptional(?string $token): ?array
{
    if (!is_string($token) || trim($token) === '') {
        return null;
    }
    $parts = explode('.', trim($token), 2);
    if (count($parts) !== 2 || !ctype_digit($parts[0]) || $parts[1] === '') {
        return null;
    }
    $uid = (int)$parts[0];
    if ($uid <= 0) {
        return null;
    }
    $row = GameDB::fetch(
        'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
         FROM 5025241164_sudoverse_users
         WHERE id = ?',
        [$uid]
    );
    if (!$row) {
        return null;
    }
    $expected = makeAuthToken($row);
    if (!hash_equals($expected, trim($token))) {
        return null;
    }
    return $row;
}

function authenticateUserRequired(?string $token): array
{
    $row = authenticateUserOptional($token);
    if (!$row) {
        sendError('Authentication required. Please sign in again.', 401);
    }
    return $row;
}

function upsertLevelScoreRow(int $userId, string $username, string $variantId, string $levelId, int $stars, int $bestTimeMs, int $heartsLeft, int $nowTs): void
{
    $safeVariant = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $variantId) ?? 'classic', 0, 32);
    if ($safeVariant === '') {
        $safeVariant = 'classic';
    }
    $safeLevel = substr(preg_replace('/[^a-zA-Z0-9_.-]/', '', $levelId) ?? '', 0, 64);
    if ($safeLevel === '') {
        return;
    }
    $clampedStars = max(0, min(3, $stars));
    $clampedTime = max(100, min(86400000, $bestTimeMs));
    $clampedHearts = max(0, min(5, $heartsLeft));

    $existing = GameDB::fetch(
        'SELECT id, stars, best_time_ms, hearts_left
         FROM 5025241164_sudoverse_scores
         WHERE user_id = ? AND level_id = ?',
        [$userId, $safeLevel]
    );

    if (!$existing) {
        try {
            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_scores
                    (user_id, username, variant_id, level_id, stars, best_time_ms, hearts_left, updated_ts)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [$userId, $username, $safeVariant, $safeLevel, $clampedStars, $clampedTime, $clampedHearts, $nowTs]
            );
        } catch (Throwable $fallbackErr) {
            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_scores
                    (user_id, username, variant_id, level_id, stars, best_time_ms, hearts_left)
                 VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$userId, $username, $safeVariant, $safeLevel, $clampedStars, $clampedTime, $clampedHearts]
            );
        }
        return;
    }

    $oldStars = (int)$existing['stars'];
    $oldTime = (int)$existing['best_time_ms'];
    $oldHearts = (int)$existing['hearts_left'];

    $isBetter = ($clampedStars > $oldStars)
        || ($clampedStars === $oldStars && $clampedTime < $oldTime)
        || ($clampedStars === $oldStars && $clampedTime === $oldTime && $clampedHearts > $oldHearts);

    if ($isBetter) {
        try {
            GameDB::query(
                'UPDATE 5025241164_sudoverse_scores
                 SET username = ?, variant_id = ?, stars = ?, best_time_ms = ?, hearts_left = ?, updated_ts = ?
                 WHERE id = ?',
                [$username, $safeVariant, $clampedStars, $clampedTime, $clampedHearts, $nowTs, (int)$existing['id']]
            );
        } catch (Throwable $fallbackErr) {
            GameDB::query(
                'UPDATE 5025241164_sudoverse_scores
                 SET username = ?, variant_id = ?, stars = ?, best_time_ms = ?, hearts_left = ?
                 WHERE id = ?',
                [$username, $safeVariant, $clampedStars, $clampedTime, $clampedHearts, (int)$existing['id']]
            );
        }
    }
}

function recalculateUserTotals(int $userId): void
{
    $agg = GameDB::fetch(
        'SELECT COALESCE(SUM(stars), 0) AS total_stars, COUNT(*) AS levels_cleared
         FROM 5025241164_sudoverse_scores
         WHERE user_id = ?',
        [$userId]
    );
    $totalStars = $agg ? (int)$agg['total_stars'] : 0;
    $levelsCleared = $agg ? (int)$agg['levels_cleared'] : 0;

    GameDB::query(
        'UPDATE 5025241164_sudoverse_users
         SET total_stars = ?, levels_cleared = ?
         WHERE id = ?',
        [$totalStars, $levelsCleared, $userId]
    );
}

function syncBatchScores(int $userId, string $username, array $scoresList, int $bestEndless, int $nowTs): void
{
    $count = 0;
    foreach ($scoresList as $sc) {
        if ($count >= 120) {
            break;
        }
        if (!is_array($sc)) {
            continue;
        }
        $lvl = isset($sc['levelId']) && is_string($sc['levelId']) ? $sc['levelId'] : '';
        if ($lvl === '') {
            continue;
        }
        $var = isset($sc['variantId']) && is_string($sc['variantId']) ? $sc['variantId'] : 'classic';
        $stars = isset($sc['stars']) ? (int)$sc['stars'] : 0;
        $timeMs = isset($sc['bestTimeMs']) ? (int)$sc['bestTimeMs'] : 60000;
        $hearts = isset($sc['heartsLeft']) ? (int)$sc['heartsLeft'] : 5;
        upsertLevelScoreRow($userId, $username, $var, $lvl, $stars, $timeMs, $hearts, $nowTs);
        $count++;
    }
    if ($count > 0) {
        recalculateUserTotals($userId);
    }
    if ($bestEndless > 0) {
        GameDB::query(
            'UPDATE 5025241164_sudoverse_users
             SET best_endless_score = GREATEST(best_endless_score, ?)
             WHERE id = ?',
            [$bestEndless, $userId]
        );
    }
}

/* -------------------------------------------------------------------------- */
/* VERSUS ROOM HELPERS                                                        */
/* -------------------------------------------------------------------------- */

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

    if ($mode === 'coop') {
        $isCustom = !empty($rawConfig['isCustom']);
        $levelId = isset($rawConfig['levelId']) ? (int)$rawConfig['levelId'] : ($isCustom ? 0 : 1);
        if ($isCustom) {
            $levelId = 0;
        } else {
            if ($levelId < 1) {
                $levelId = 1;
            }
            if ($levelId > 20) {
                $levelId = 20;
            }
        }

        $heartsRaw = isset($rawConfig['maxHearts']) ? (int)$rawConfig['maxHearts'] : 7;
        $maxHearts = in_array($heartsRaw, [5, 7, 10], true) ? $heartsRaw : 7;

        $btRaw = isset($rawConfig['boardType']) && is_string($rawConfig['boardType'])
            ? $rawConfig['boardType']
            : 'normal';
        $boardType = $btRaw === 'mirror' ? 'mirror' : 'normal';

        $timerRaw = isset($rawConfig['timerSec']) ? (int)$rawConfig['timerSec'] : ($isCustom ? 540 : 420);
        $timerSec = max(300, min(1200, $timerRaw));

        $allowedCoopVariants = [
            'classic', 'thermo', 'palindrome', 'between', 'whispers',
            'killer', 'arrow', 'zipper', 'kropki', 'xv', 'sandwich', 'evenodd',
        ];
        $variantsRaw = isset($rawConfig['variants']) && is_array($rawConfig['variants'])
            ? array_values(array_slice(array_filter($rawConfig['variants'], static function ($v) use ($allowedCoopVariants) {
                return is_string($v) && in_array($v, $allowedCoopVariants, true);
            }), 0, 3))
            : ['classic'];

        return [
            'isCustom' => $isCustom,
            'levelId' => $levelId,
            'maxHearts' => $maxHearts,
            'boardType' => $boardType,
            'variants' => count($variantsRaw) > 0 ? $variantsRaw : ['classic'],
            'timerSec' => $timerSec,
        ];
    }

    if ($mode === 'sabotage') {
        $boardCount = isset($rawConfig['boardCount']) ? (int)$rawConfig['boardCount'] : 2;
        if ($boardCount < 1) {
            $boardCount = 1;
        }
        if ($boardCount > 3) {
            $boardCount = 3;
        }

        $allowedPools = [
            'classic', 'hybrid', 'thermo', 'palindrome', 'between', 'whispers',
            'killer', 'arrow', 'zipper', 'kropki', 'xv', 'sandwich', 'evenodd',
        ];
        $poolRaw = isset($rawConfig['variantPool']) && is_string($rawConfig['variantPool'])
            ? $rawConfig['variantPool']
            : 'classic';
        $variantPool = in_array($poolRaw, $allowedPools, true) ? $poolRaw : 'classic';

        return [
            'boardCount' => $boardCount,
            'maxHearts' => 5,
            'variantPool' => $variantPool,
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

function defaultSabotageState(): array
{
    return [
        'backpack' => [],
        'incomingSabotage' => null,
        'incomingChrono' => null,
        'pilferNotice' => null,
        'activeSabotage' => null,
        'shieldUntilTs' => 0,
    ];
}

function parseSabotageState($rawJson): array
{
    $base = defaultSabotageState();
    if (!is_string($rawJson) || trim($rawJson) === '') {
        return $base;
    }
    $decoded = json_decode($rawJson, true);
    if (!is_array($decoded)) {
        return $base;
    }
    return [
        'backpack' => isset($decoded['backpack']) && is_array($decoded['backpack'])
            ? array_values(array_slice(array_filter($decoded['backpack'], 'is_string'), 0, 2))
            : [],
        'incomingSabotage' => isset($decoded['incomingSabotage']) && is_array($decoded['incomingSabotage'])
            ? $decoded['incomingSabotage']
            : null,
        'incomingChrono' => isset($decoded['incomingChrono']) && is_array($decoded['incomingChrono'])
            ? $decoded['incomingChrono']
            : null,
        'pilferNotice' => isset($decoded['pilferNotice']) && is_array($decoded['pilferNotice'])
            ? $decoded['pilferNotice']
            : null,
        'activeSabotage' => isset($decoded['activeSabotage']) && is_array($decoded['activeSabotage'])
            ? $decoded['activeSabotage']
            : null,
        'shieldUntilTs' => isset($decoded['shieldUntilTs']) ? (int)$decoded['shieldUntilTs'] : 0,
    ];
}

function validPowerUpIds(): array
{
    return [
        'ink_fog', 'phantom_mask', 'rule_blackout', 'earthquake_shake',
        'board_flip', 'mirror_lock', 'numpad_scramble',
        'insight_reveal', 'candidate_scan', 'aegis_shield',
        'heart_mend', 'chrono_freeze', 'backpack_pilfer',
    ];
}

function defaultCoopPlayerState(int $unlockedLevel = 1, bool $isTester = false): array
{
    return [
        'grid' => '',
        'bonusSec' => 0,
        'moveCounter' => 0,
        'peeksLeft' => 2,
        'strikesMade' => 0,
        'unlockedLevel' => max(1, min(20, $unlockedLevel)),
        'isTester' => $isTester,
    ];
}

function parseCoopPlayerState($rawJson): array
{
    $base = defaultCoopPlayerState();
    if (!is_string($rawJson) || trim($rawJson) === '') {
        return $base;
    }
    $decoded = json_decode($rawJson, true);
    if (!is_array($decoded)) {
        return $base;
    }
    return [
        'grid' => isset($decoded['grid']) && is_string($decoded['grid']) && preg_match('/^[0-9]{81}$/', $decoded['grid']) === 1
            ? $decoded['grid']
            : '',
        'bonusSec' => isset($decoded['bonusSec']) ? max(0, (int)$decoded['bonusSec']) : 0,
        'moveCounter' => isset($decoded['moveCounter']) ? max(0, (int)$decoded['moveCounter']) : 0,
        'peeksLeft' => isset($decoded['peeksLeft']) ? max(0, min(2, (int)$decoded['peeksLeft'])) : 2,
        'strikesMade' => isset($decoded['strikesMade']) ? max(0, (int)$decoded['strikesMade']) : 0,
        'unlockedLevel' => isset($decoded['unlockedLevel']) ? max(1, min(20, (int)$decoded['unlockedLevel'])) : 1,
        'isTester' => !empty($decoded['isTester']),
    ];
}

function parseCoopRoomState($rawJson): array
{
    $base = ['matchStartedTs' => 0, 'activePeek' => null, 'customMatch' => null];
    if (!is_string($rawJson) || trim($rawJson) === '') {
        return $base;
    }
    $decoded = json_decode($rawJson, true);
    if (!is_array($decoded)) {
        return $base;
    }
    return [
        'matchStartedTs' => isset($decoded['matchStartedTs']) ? (int)$decoded['matchStartedTs'] : 0,
        'activePeek' => isset($decoded['activePeek']) && is_array($decoded['activePeek']) ? $decoded['activePeek'] : null,
        'customMatch' => isset($decoded['customMatch']) && is_array($decoded['customMatch']) ? $decoded['customMatch'] : null,
    ];
}

function validateCoopCustomMatch($raw): ?array
{
    if (!is_array($raw) || !isset($raw['p1']) || !isset($raw['p2']) || !is_array($raw['p1']) || !is_array($raw['p2'])) {
        return null;
    }
    foreach (['p1', 'p2'] as $side) {
        $g = isset($raw[$side]['givens']) && is_string($raw[$side]['givens']) ? trim($raw[$side]['givens']) : '';
        $s = isset($raw[$side]['solution']) && is_string($raw[$side]['solution']) ? trim($raw[$side]['solution']) : '';
        if (preg_match('/^[0-9]{81}$/', $g) !== 1 || preg_match('/^[1-9]{81}$/', $s) !== 1) {
            return null;
        }
    }
    $bt = isset($raw['boardType']) && $raw['boardType'] === 'mirror' ? 'mirror' : 'normal';
    $timer = isset($raw['timerSec']) ? max(300, min(1200, (int)$raw['timerSec'])) : 540;
    $variants = isset($raw['variants']) && is_array($raw['variants'])
        ? array_values(array_slice(array_filter($raw['variants'], 'is_string'), 0, 3))
        : ['classic'];
    $title = isset($raw['title']) && is_string($raw['title'])
        ? mb_substr(trim($raw['title']), 0, 48)
        : 'Custom CO-OP';

    return [
        'id' => 0,
        'code' => 'COOP-CUSTOM',
        'phase' => 2,
        'isCustom' => true,
        'title' => $title !== '' ? $title : 'Custom CO-OP',
        'boardType' => $bt,
        'variants' => count($variants) > 0 ? $variants : ['classic'],
        'timerSec' => $timer,
        'p1' => [
            'givens' => trim((string)$raw['p1']['givens']),
            'solution' => trim((string)$raw['p1']['solution']),
            'variants' => isset($raw['p1']['variants']) && is_array($raw['p1']['variants']) ? $raw['p1']['variants'] : [],
            'crossClues' => isset($raw['p1']['crossClues']) && is_array($raw['p1']['crossClues']) ? $raw['p1']['crossClues'] : [],
        ],
        'p2' => [
            'givens' => trim((string)$raw['p2']['givens']),
            'solution' => trim((string)$raw['p2']['solution']),
            'variants' => isset($raw['p2']['variants']) && is_array($raw['p2']['variants']) ? $raw['p2']['variants'] : [],
            'crossClues' => isset($raw['p2']['crossClues']) && is_array($raw['p2']['crossClues']) ? $raw['p2']['crossClues'] : [],
        ],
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
    $modeStr = (string)$room['mode'];
    $boards = null;
    $coopRoomState = null;
    if ($modeStr === 'coop') {
        $rawCoopRoom = parseCoopRoomState($room['boards_json'] ?? null);
        $p1Coop = defaultCoopPlayerState();
        $p2Coop = defaultCoopPlayerState();
        $hasP2 = false;
        foreach ($players as $pl) {
            if ((int)$pl['player_slot'] === 1) {
                $p1Coop = parseCoopPlayerState($pl['custom_board_json'] ?? null);
            } elseif ((int)$pl['player_slot'] === 2) {
                $p2Coop = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                $hasP2 = true;
            }
        }
        $anyTester = !empty($p1Coop['isTester']) || ($hasP2 && !empty($p2Coop['isTester']));
        $roomUnlockedLevel = $anyTester
            ? 20
            : ($hasP2 ? min($p1Coop['unlockedLevel'], $p2Coop['unlockedLevel']) : $p1Coop['unlockedLevel']);
        $maxHearts = isset($config['maxHearts']) ? (int)$config['maxHearts'] : 7;
        $timerSec = isset($config['timerSec']) ? (int)$config['timerSec'] : 420;
        $totalBonusSec = $p1Coop['bonusSec'] + $p2Coop['bonusSec'];
        $sharedHearts = max(0, $maxHearts - $p1Coop['strikesMade'] - $p2Coop['strikesMade']);
        $elapsed = $rawCoopRoom['matchStartedTs'] > 0 ? max(0, time() - $rawCoopRoom['matchStartedTs']) : 0;
        $remainingSec = max(0, $timerSec + $totalBonusSec - $elapsed);
        $coopRoomState = [
            'matchStartedTs' => $rawCoopRoom['matchStartedTs'],
            'sharedHearts' => $sharedHearts,
            'maxHearts' => $maxHearts,
            'totalBonusSec' => $totalBonusSec,
            'remainingSec' => $remainingSec,
            'teamMoves' => $p1Coop['moveCounter'] + $p2Coop['moveCounter'],
            'activePeek' => $rawCoopRoom['activePeek'],
            'roomUnlockedLevel' => $roomUnlockedLevel,
            'customMatch' => $rawCoopRoom['customMatch'],
        ];
    } elseif (($status === 'playing' || $status === 'finished') && !empty($room['boards_json'])) {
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
        $sabotageState = null;
        $coopState = null;
        if ($modeStr === 'sabotage') {
            $sabotageState = parseSabotageState($p['custom_board_json'] ?? null);
        } elseif ($modeStr === 'coop') {
            $coopState = parseCoopPlayerState($p['custom_board_json'] ?? null);
        } elseif ($exposeCustomBoard && !empty($p['custom_board_json'])) {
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
            'sabotageState' => $sabotageState,
            'coopState' => $coopState,
            'unlockedLevel' => $coopState !== null ? (int)$coopState['unlockedLevel'] : null,
            'isTester' => $coopState !== null ? !empty($coopState['isTester']) : false,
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
            'mode' => $modeStr,
            'status' => $status,
            'config' => $config,
            'boards' => $boards,
            'coopRoomState' => $coopRoomState,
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
        if ($p1Fin && $p2Elim) {
            return ['winnerSlot' => 1, 'winReason' => 'opponent_eliminated'];
        }
        if ($p2Fin && $p1Elim) {
            return ['winnerSlot' => 2, 'winReason' => 'opponent_eliminated'];
        }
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

/* -------------------------------------------------------------------------- */
/* ROUTE DISPATCHER                                                           */
/* -------------------------------------------------------------------------- */

try {
    $nowTs = time();

    switch ($action) {
        /* ==================== ACCOUNT AUTH & PROFILE ==================== */

        case 'register': {
            ensureTablesExist();
            $username = sanitizeUsername($input['username'] ?? '');
            $password = isset($input['password']) && is_string($input['password']) ? $input['password'] : '';

            if ($username === '') {
                sendError('Username must be 3–24 characters using letters, numbers, "_", ".", or "-".', 400);
            }
            if (strlen($password) < 4 || strlen($password) > 72) {
                sendError('Password must be between 4 and 72 characters.', 400);
            }

            $existing = GameDB::fetch(
                'SELECT id FROM 5025241164_sudoverse_users WHERE LOWER(username) = LOWER(?)',
                [$username]
            );
            if ($existing) {
                sendError('That username is already taken. Try signing in instead.', 409);
            }

            $hash = password_hash($password, PASSWORD_DEFAULT);
            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_users
                    (username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts)
                 VALUES (?, ?, 0, 0, 0, 0, ?, ?)',
                [$username, $hash, $nowTs, $nowTs]
            );

            $userRow = GameDB::fetch(
                'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
                 FROM 5025241164_sudoverse_users
                 WHERE LOWER(username) = LOWER(?)',
                [$username]
            );
            if (!$userRow) {
                sendError('Could not create user account.', 500);
            }

            $initialScores = isset($input['initialScores']) && is_array($input['initialScores']) ? $input['initialScores'] : [];
            $bestEndless = isset($input['bestEndlessScore']) ? max(0, (int)$input['bestEndlessScore']) : 0;
            if (count($initialScores) > 0 || $bestEndless > 0) {
                syncBatchScores((int)$userRow['id'], (string)$userRow['username'], $initialScores, $bestEndless, $nowTs);
                $userRow = GameDB::fetch(
                    'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
                     FROM 5025241164_sudoverse_users
                     WHERE id = ?',
                    [(int)$userRow['id']]
                );
            }

            $authToken = makeAuthToken($userRow);
            sendJson([
                'ok' => true,
                'authToken' => $authToken,
                'user' => formatUserProfile($userRow),
            ]);
            break;
        }

        case 'login': {
            ensureTablesExist();
            $username = trim((string)($input['username'] ?? ''));
            $password = isset($input['password']) && is_string($input['password']) ? $input['password'] : '';

            if ($username === '' || $password === '') {
                sendError('Enter both username and password.', 400);
            }

            $userRow = GameDB::fetch(
                'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
                 FROM 5025241164_sudoverse_users
                 WHERE LOWER(username) = LOWER(?)',
                [$username]
            );
            if (!$userRow || !password_verify($password, (string)$userRow['password_hash'])) {
                sendError('Invalid username or password.', 401);
            }

            GameDB::query(
                'UPDATE 5025241164_sudoverse_users SET last_login_ts = ? WHERE id = ?',
                [$nowTs, (int)$userRow['id']]
            );
            $userRow['last_login_ts'] = $nowTs;

            $syncScores = isset($input['syncScores']) && is_array($input['syncScores']) ? $input['syncScores'] : [];
            $bestEndless = isset($input['bestEndlessScore']) ? max(0, (int)$input['bestEndlessScore']) : 0;
            if (count($syncScores) > 0 || $bestEndless > 0) {
                syncBatchScores((int)$userRow['id'], (string)$userRow['username'], $syncScores, $bestEndless, $nowTs);
                $userRow = GameDB::fetch(
                    'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
                     FROM 5025241164_sudoverse_users
                     WHERE id = ?',
                    [(int)$userRow['id']]
                );
            }

            $authToken = makeAuthToken($userRow);
            sendJson([
                'ok' => true,
                'authToken' => $authToken,
                'user' => formatUserProfile($userRow),
            ]);
            break;
        }

        case 'get_profile': {
            ensureTablesExist();
            if (!empty($input['isTester']) && empty($input['authToken'])) {
                sendJson(['ok' => true, 'tester' => true]);
            }
            $userRow = authenticateUserRequired(isset($input['authToken']) ? (string)$input['authToken'] : null);
            sendJson([
                'ok' => true,
                'user' => formatUserProfile($userRow),
            ]);
            break;
        }

        /* ==================== SCORES & LEADERBOARDS ==================== */

        case 'submit_score': {
            ensureTablesExist();
            $rawToken = isset($input['authToken']) ? trim((string)$input['authToken']) : '';
            if (!empty($input['isTester']) && $rawToken === '') {
                sendJson(['ok' => true, 'tester' => true]);
            }
            $userRow = authenticateUserRequired($rawToken !== '' ? $rawToken : null);
            $uid = (int)$userRow['id'];
            $uname = (string)$userRow['username'];

            $levelId = isset($input['levelId']) && is_string($input['levelId']) ? trim($input['levelId']) : '';
            if ($levelId !== '') {
                $variantId = isset($input['variantId']) && is_string($input['variantId']) ? trim($input['variantId']) : 'classic';
                $stars = isset($input['stars']) ? (int)$input['stars'] : 0;
                $bestTimeMs = isset($input['bestTimeMs']) ? (int)$input['bestTimeMs'] : 60000;
                $heartsLeft = isset($input['heartsLeft']) ? (int)$input['heartsLeft'] : 0;
                upsertLevelScoreRow($uid, $uname, $variantId, $levelId, $stars, $bestTimeMs, $heartsLeft, $nowTs);
                recalculateUserTotals($uid);
            }

            if (isset($input['endlessScore'])) {
                $endlessScore = max(0, (int)$input['endlessScore']);
                if ($endlessScore > 0) {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_users
                         SET best_endless_score = GREATEST(best_endless_score, ?)
                         WHERE id = ?',
                        [$endlessScore, $uid]
                    );
                }
            }

            if (!empty($input['vsWin'])) {
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_users
                     SET vs_wins = vs_wins + 1
                     WHERE id = ?',
                    [$uid]
                );
            }

            $fresh = GameDB::fetch(
                'SELECT id, username, password_hash, total_stars, levels_cleared, best_endless_score, vs_wins, created_ts, last_login_ts
                 FROM 5025241164_sudoverse_users
                 WHERE id = ?',
                [$uid]
            );
            sendJson([
                'ok' => true,
                'user' => $fresh ? formatUserProfile($fresh) : formatUserProfile($userRow),
            ]);
            break;
        }

        case 'get_level_leaderboard': {
            ensureTablesExist();
            $levelId = isset($input['levelId']) && is_string($input['levelId']) ? trim($input['levelId']) : '';
            if ($levelId === '') {
                sendError('Missing levelId.', 400);
            }
            $caller = authenticateUserOptional(isset($input['authToken']) ? (string)$input['authToken'] : null);
            $callerId = $caller ? (int)$caller['id'] : 0;

            $rows = GameDB::fetchAll(
                'SELECT user_id, username, variant_id, level_id, stars, best_time_ms, hearts_left
                 FROM 5025241164_sudoverse_scores
                 WHERE level_id = ?
                 ORDER BY stars DESC, best_time_ms ASC, hearts_left DESC, id ASC
                 LIMIT 50',
                [$levelId]
            );
            $rows = is_array($rows) ? $rows : [];

            $entries = [];
            $myEntry = null;
            $rank = 1;
            foreach ($rows as $r) {
                $item = [
                    'rank' => $rank,
                    'userId' => (int)$r['user_id'],
                    'username' => (string)$r['username'],
                    'stars' => (int)$r['stars'],
                    'bestTimeMs' => (int)$r['best_time_ms'],
                    'heartsLeft' => (int)$r['hearts_left'],
                    'isMe' => $callerId > 0 && ((int)$r['user_id']) === $callerId,
                ];
                $entries[] = $item;
                if ($item['isMe']) {
                    $myEntry = $item;
                }
                $rank++;
            }

            if ($callerId > 0 && $myEntry === null) {
                $mine = GameDB::fetch(
                    'SELECT id, user_id, username, stars, best_time_ms, hearts_left
                     FROM 5025241164_sudoverse_scores
                     WHERE level_id = ? AND user_id = ?',
                    [$levelId, $callerId]
                );
                if ($mine) {
                    $better = GameDB::fetch(
                        'SELECT COUNT(*) AS cnt
                         FROM 5025241164_sudoverse_scores
                         WHERE level_id = ?
                           AND (
                             stars > ?
                             OR (stars = ? AND best_time_ms < ?)
                             OR (stars = ? AND best_time_ms = ? AND hearts_left > ?)
                             OR (stars = ? AND best_time_ms = ? AND hearts_left = ? AND id < ?)
                           )',
                        [
                            $levelId,
                            (int)$mine['stars'],
                            (int)$mine['stars'], (int)$mine['best_time_ms'],
                            (int)$mine['stars'], (int)$mine['best_time_ms'], (int)$mine['hearts_left'],
                            (int)$mine['stars'], (int)$mine['best_time_ms'], (int)$mine['hearts_left'], (int)$mine['id'],
                        ]
                    );
                    $myEntry = [
                        'rank' => ($better ? (int)$better['cnt'] : 0) + 1,
                        'userId' => (int)$mine['user_id'],
                        'username' => (string)$mine['username'],
                        'stars' => (int)$mine['stars'],
                        'bestTimeMs' => (int)$mine['best_time_ms'],
                        'heartsLeft' => (int)$mine['hearts_left'],
                        'isMe' => true,
                    ];
                }
            }

            sendJson([
                'ok' => true,
                'levelId' => $levelId,
                'entries' => $entries,
                'myEntry' => $myEntry,
            ]);
            break;
        }

        case 'get_global_leaderboard': {
            ensureTablesExist();
            $category = isset($input['category']) && is_string($input['category']) ? trim($input['category']) : 'stars';
            if (!in_array($category, ['stars', 'endless', 'vs_wins'], true)) {
                $category = 'stars';
            }
            $caller = authenticateUserOptional(isset($input['authToken']) ? (string)$input['authToken'] : null);
            $callerId = $caller ? (int)$caller['id'] : 0;

            if ($category === 'endless') {
                $orderSql = 'ORDER BY best_endless_score DESC, total_stars DESC, id ASC';
            } elseif ($category === 'vs_wins') {
                $orderSql = 'ORDER BY vs_wins DESC, total_stars DESC, id ASC';
            } else {
                $orderSql = 'ORDER BY total_stars DESC, levels_cleared DESC, id ASC';
            }

            $rows = GameDB::fetchAll(
                "SELECT id, username, total_stars, levels_cleared, best_endless_score, vs_wins
                 FROM 5025241164_sudoverse_users
                 {$orderSql}
                 LIMIT 50",
                []
            );
            $rows = is_array($rows) ? $rows : [];

            $entries = [];
            $myEntry = null;
            $rank = 1;
            foreach ($rows as $r) {
                $item = [
                    'rank' => $rank,
                    'userId' => (int)$r['id'],
                    'username' => (string)$r['username'],
                    'totalStars' => (int)$r['total_stars'],
                    'levelsCleared' => (int)$r['levels_cleared'],
                    'bestEndlessScore' => (int)$r['best_endless_score'],
                    'vsWins' => (int)$r['vs_wins'],
                    'isMe' => $callerId > 0 && ((int)$r['id']) === $callerId,
                ];
                $entries[] = $item;
                if ($item['isMe']) {
                    $myEntry = $item;
                }
                $rank++;
            }

            if ($caller && $myEntry === null) {
                if ($category === 'endless') {
                    $better = GameDB::fetch(
                        'SELECT COUNT(*) AS cnt FROM 5025241164_sudoverse_users
                         WHERE best_endless_score > ?
                            OR (best_endless_score = ? AND total_stars > ?)
                            OR (best_endless_score = ? AND total_stars = ? AND id < ?)',
                        [
                            (int)$caller['best_endless_score'],
                            (int)$caller['best_endless_score'], (int)$caller['total_stars'],
                            (int)$caller['best_endless_score'], (int)$caller['total_stars'], (int)$caller['id'],
                        ]
                    );
                } elseif ($category === 'vs_wins') {
                    $better = GameDB::fetch(
                        'SELECT COUNT(*) AS cnt FROM 5025241164_sudoverse_users
                         WHERE vs_wins > ?
                            OR (vs_wins = ? AND total_stars > ?)
                            OR (vs_wins = ? AND total_stars = ? AND id < ?)',
                        [
                            (int)$caller['vs_wins'],
                            (int)$caller['vs_wins'], (int)$caller['total_stars'],
                            (int)$caller['vs_wins'], (int)$caller['total_stars'], (int)$caller['id'],
                        ]
                    );
                } else {
                    $better = GameDB::fetch(
                        'SELECT COUNT(*) AS cnt FROM 5025241164_sudoverse_users
                         WHERE total_stars > ?
                            OR (total_stars = ? AND levels_cleared > ?)
                            OR (total_stars = ? AND levels_cleared = ? AND id < ?)',
                        [
                            (int)$caller['total_stars'],
                            (int)$caller['total_stars'], (int)$caller['levels_cleared'],
                            (int)$caller['total_stars'], (int)$caller['levels_cleared'], (int)$caller['id'],
                        ]
                    );
                }

                $myEntry = [
                    'rank' => ($better ? (int)$better['cnt'] : 0) + 1,
                    'userId' => (int)$caller['id'],
                    'username' => (string)$caller['username'],
                    'totalStars' => (int)$caller['total_stars'],
                    'levelsCleared' => (int)$caller['levels_cleared'],
                    'bestEndlessScore' => (int)$caller['best_endless_score'],
                    'vsWins' => (int)$caller['vs_wins'],
                    'isMe' => true,
                ];
            }

            sendJson([
                'ok' => true,
                'category' => $category,
                'entries' => $entries,
                'myEntry' => $myEntry,
            ]);
            break;
        }

        /* ==================== VERSUS 1v1 ROOMS ==================== */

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
            if (!in_array($mode, ['create_play', 'race', 'sabotage', 'coop'], true)) {
                sendError('Invalid room mode.', 400);
            }

            $playerName = sanitizePlayerName($input['playerName'] ?? '', 'Player 1');
            $rawConfig = isset($input['config']) && is_array($input['config']) ? $input['config'] : [];
            $config = normalizeConfig($mode, $rawConfig);
            $roomCode = generateUniqueRoomCode();
            $token = bin2hex(random_bytes(16));
            $initialCustomJson = null;

            if ($mode === 'coop') {
                $p1Tester = !empty($input['isTester']);
                $p1Unlocked = $p1Tester ? 20 : max(1, min(20, (int)($input['unlockedLevel'] ?? 1)));
                if (isset($config['levelId']) && (int)$config['levelId'] > $p1Unlocked) {
                    $config['levelId'] = $p1Unlocked;
                }
                $initialCustomJson = json_encode(defaultCoopPlayerState($p1Unlocked, $p1Tester));
            }

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_rooms
                    (room_code, mode, status, config_json, boards_json, winner_slot, win_reason, created_ts, updated_ts)
                 VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?, ?)',
                [$roomCode, $mode, 'waiting', json_encode($config), $nowTs, $nowTs]
            );

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_players
                    (room_code, player_slot, player_token, player_name, is_ready, custom_board_json, hearts_left, last_seen_ts)
                 VALUES (?, 1, ?, ?, 0, ?, ?, ?)',
                [$roomCode, $token, $playerName, $initialCustomJson, $config['maxHearts'], $nowTs]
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
            if (!is_array($config)) {
                $config = normalizeConfig((string)$room['mode'], []);
            }
            $maxHearts = isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5;
            $playerName = sanitizePlayerName($input['playerName'] ?? '', 'Player 2');
            $token = bin2hex(random_bytes(16));
            $initialCustomJson = null;

            if ((string)$room['mode'] === 'coop') {
                $p2Tester = !empty($input['isTester']);
                $p2Unlocked = $p2Tester ? 20 : max(1, min(20, (int)($input['unlockedLevel'] ?? 1)));
                $initialCustomJson = json_encode(defaultCoopPlayerState($p2Unlocked, $p2Tester));

                $p1Row = $players[0] ?? null;
                $p1Coop = $p1Row ? parseCoopPlayerState($p1Row['custom_board_json'] ?? null) : defaultCoopPlayerState();
                $anyTester = $p2Tester || !empty($p1Coop['isTester']);
                $roomCap = $anyTester ? 20 : min($p1Coop['unlockedLevel'], $p2Unlocked);
                if (isset($config['levelId']) && (int)$config['levelId'] > $roomCap) {
                    $config['levelId'] = $roomCap;
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms SET config_json = ?, updated_ts = ? WHERE room_code = ?',
                        [json_encode($config), $nowTs, $roomCode]
                    );
                }
            }

            GameDB::query(
                'INSERT INTO 5025241164_sudoverse_players
                    (room_code, player_slot, player_token, player_name, is_ready, custom_board_json, hearts_left, last_seen_ts)
                 VALUES (?, 2, ?, ?, 0, ?, ?, ?)',
                [$roomCode, $token, $playerName, $initialCustomJson, $maxHearts, $nowTs]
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

            if ((string)$room['mode'] === 'coop') {
                $p1Coop = defaultCoopPlayerState();
                $p2Coop = null;
                foreach ($players as $pl) {
                    if ((int)$pl['player_slot'] === 1) {
                        $p1Coop = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                    } elseif ((int)$pl['player_slot'] === 2) {
                        $p2Coop = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                    }
                }
                $anyTester = !empty($p1Coop['isTester']) || ($p2Coop !== null && !empty($p2Coop['isTester']));
                $roomCap = $anyTester
                    ? 20
                    : ($p2Coop !== null ? min($p1Coop['unlockedLevel'], $p2Coop['unlockedLevel']) : $p1Coop['unlockedLevel']);
                if (!empty($config['isCustom'])) {
                    if (!$anyTester && $roomCap < 11) {
                        sendError('Clear Level 10 to unlock Custom Match.', 403);
                    }
                } elseif ((int)$config['levelId'] > $roomCap) {
                    sendError('Level ' . (int)$config['levelId'] . ' is locked for this room (unlocked up to Lv ' . $roomCap . ').', 403);
                }
            }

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

            if ($mode === 'coop') {
                $p1CoopPrev = defaultCoopPlayerState();
                $p2CoopPrev = defaultCoopPlayerState();
                foreach ($players as $pl) {
                    if ((int)$pl['player_slot'] === 1) {
                        $p1CoopPrev = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                    } elseif ((int)$pl['player_slot'] === 2) {
                        $p2CoopPrev = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                    }
                }
                $anyTester = !empty($p1CoopPrev['isTester']) || !empty($p2CoopPrev['isTester']);
                $roomCap = $anyTester ? 20 : min($p1CoopPrev['unlockedLevel'], $p2CoopPrev['unlockedLevel']);

                $isCustomMatch = !empty($config['isCustom']);
                $validatedCustom = null;
                if ($isCustomMatch) {
                    if (!$anyTester && $roomCap < 11) {
                        sendError('Clear Level 10 to unlock Custom Match.', 403);
                    }
                    $validatedCustom = validateCoopCustomMatch($input['customMatch'] ?? null);
                    if (!$validatedCustom) {
                        sendError('Invalid Custom CO-OP match payload.', 400);
                    }
                    $config['boardType'] = $validatedCustom['boardType'];
                    $config['variants'] = $validatedCustom['variants'];
                    $config['timerSec'] = $validatedCustom['timerSec'];
                } else {
                    if (isset($config['levelId']) && (int)$config['levelId'] > $roomCap) {
                        sendError('Selected level exceeds the room unlock cap (Lv ' . $roomCap . ').', 403);
                    }
                }

                $maxHearts = isset($config['maxHearts']) ? (int)$config['maxHearts'] : 7;
                $coopRoomJson = json_encode([
                    'matchStartedTs' => $nowTs,
                    'activePeek' => null,
                    'customMatch' => $validatedCustom,
                ]);

                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms
                     SET status = ?, config_json = ?, boards_json = ?, winner_slot = NULL, win_reason = NULL, updated_ts = ?
                     WHERE room_code = ?',
                    ['playing', json_encode($config), $coopRoomJson, $nowTs, $roomCode]
                );
                foreach ($players as $pl) {
                    $prevState = parseCoopPlayerState($pl['custom_board_json'] ?? null);
                    $freshState = defaultCoopPlayerState($prevState['unlockedLevel'], !empty($prevState['isTester']));
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_players
                         SET custom_board_json = ?, current_board_idx = 0, filled_count = 0, hearts_left = ?, max_streak = 0,
                             finish_time_ms = NULL, is_finished = 0, is_eliminated = 0, last_seen_ts = ?
                         WHERE id = ?',
                        [json_encode($freshState), $maxHearts, $nowTs, (int)$pl['id']]
                    );
                }
            } elseif ($mode === 'create_play') {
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
                $maxAllowedBoards = $mode === 'sabotage' ? 3 : 5;
                $expectedCount = isset($config['boardCount']) ? (int)$config['boardCount'] : ($mode === 'sabotage' ? 2 : 3);
                if (count($rawBoards) < 1 || count($rawBoards) > $maxAllowedBoards || count($rawBoards) !== $expectedCount) {
                    sendError('Invalid board pack for match.', 400);
                }
                $cleanBoards = [];
                foreach ($rawBoards as $b) {
                    $valid = validateBoardObject($b);
                    if (!$valid) {
                        sendError('One or more generated boards are invalid.', 400);
                    }
                    $cleanBoards[] = $valid;
                }
                $maxHearts = $mode === 'sabotage' ? 5 : (isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5);
                $config['matchStartedTs'] = $nowTs;
                $initSabotageJson = $mode === 'sabotage' ? json_encode(defaultSabotageState()) : null;

                GameDB::query(
                    'UPDATE 5025241164_sudoverse_rooms
                     SET status = ?, config_json = ?, boards_json = ?, winner_slot = NULL, win_reason = NULL, updated_ts = ?
                     WHERE room_code = ?',
                    ['playing', json_encode($config), json_encode($cleanBoards), $nowTs, $roomCode]
                );
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players
                     SET custom_board_json = ?, current_board_idx = 0, filled_count = 0, hearts_left = ?, max_streak = 0,
                         finish_time_ms = NULL, is_finished = 0, is_eliminated = 0, last_seen_ts = ?
                     WHERE room_code = ?',
                    [$initSabotageJson, $maxHearts, $nowTs, $roomCode]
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
            $modeStr = (string)$room['mode'];
            $pilferResult = null;
            $hasProgressPayload = isset($input['filledCount'])
                || isset($input['heartsLeft'])
                || isset($input['currentBoardIdx'])
                || isset($input['isFinished'])
                || isset($input['isEliminated'])
                || isset($input['sabotageSync'])
                || isset($input['sabotageAction'])
                || isset($input['coopSync'])
                || isset($input['coopAction']);

            if ($status === 'waiting' && $modeStr === 'coop' && (isset($input['unlockedLevel']) || isset($input['isTester']))) {
                $callerCoopWait = parseCoopPlayerState($caller['custom_board_json'] ?? null);
                if (isset($input['isTester'])) {
                    $callerCoopWait['isTester'] = !empty($input['isTester']);
                }
                if (isset($input['unlockedLevel'])) {
                    $callerCoopWait['unlockedLevel'] = $callerCoopWait['isTester']
                        ? 20
                        : max(1, min(20, (int)$input['unlockedLevel']));
                }
                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players SET custom_board_json = ?, last_seen_ts = ? WHERE id = ?',
                    [json_encode($callerCoopWait), $nowTs, (int)$caller['id']]
                );
                [$room, $players] = fetchRoomAndPlayers($roomCode);
                sendJson(buildStateResponse($room, $players, (int)$caller['player_slot']));
                break;
            }

            if ($status === 'playing' && $modeStr === 'coop') {
                $config = json_decode((string)$room['config_json'], true);
                $maxHearts = is_array($config) && isset($config['maxHearts']) ? (int)$config['maxHearts'] : 7;
                $timerSec = is_array($config) && isset($config['timerSec']) ? (int)$config['timerSec'] : 420;
                $coopRoom = parseCoopRoomState($room['boards_json'] ?? null);
                $callerCoop = parseCoopPlayerState($caller['custom_board_json'] ?? null);
                $partnerRow = null;
                foreach ($players as $pRow) {
                    if ((int)$pRow['player_slot'] !== (int)$caller['player_slot']) {
                        $partnerRow = $pRow;
                        break;
                    }
                }
                $partnerCoop = $partnerRow ? parseCoopPlayerState($partnerRow['custom_board_json'] ?? null) : defaultCoopPlayerState();

                if (isset($input['coopSync']) && is_array($input['coopSync'])) {
                    $cs = $input['coopSync'];
                    if (isset($cs['grid']) && is_string($cs['grid']) && preg_match('/^[0-9]{81}$/', $cs['grid']) === 1) {
                        $callerCoop['grid'] = $cs['grid'];
                    }
                    if (isset($cs['bonusSec'])) {
                        $callerCoop['bonusSec'] = max($callerCoop['bonusSec'], (int)$cs['bonusSec']);
                    }
                    if (isset($cs['moveCounter'])) {
                        $callerCoop['moveCounter'] = max($callerCoop['moveCounter'], (int)$cs['moveCounter']);
                    }
                    if (isset($cs['strikesMade'])) {
                        $callerCoop['strikesMade'] = max($callerCoop['strikesMade'], (int)$cs['strikesMade']);
                    }
                }

                $teamMoves = $callerCoop['moveCounter'] + $partnerCoop['moveCounter'];

                // 1-Move Auto-Cancel Rule: if EITHER player makes 1 board move, close activePeek immediately
                if (is_array($coopRoom['activePeek'])) {
                    $startMoves = isset($coopRoom['activePeek']['startTeamMoves']) ? (int)$coopRoom['activePeek']['startTeamMoves'] : 0;
                    if ($teamMoves > $startMoves) {
                        $coopRoom['activePeek'] = null;
                    }
                }

                if (isset($input['coopAction']) && is_array($input['coopAction'])) {
                    $ca = $input['coopAction'];
                    $kind = isset($ca['kind']) && is_string($ca['kind']) ? $ca['kind'] : '';
                    if ($kind === 'start_peek' && $callerCoop['peeksLeft'] > 0 && $partnerRow) {
                        $callerCoop['peeksLeft'] = max(0, $callerCoop['peeksLeft'] - 1);
                        $coopRoom['activePeek'] = [
                            'id' => isset($ca['id']) && is_string($ca['id']) ? substr($ca['id'], 0, 48) : ('peek-' . bin2hex(random_bytes(4))),
                            'viewerSlot' => (int)$caller['player_slot'],
                            'targetSlot' => (int)$partnerRow['player_slot'],
                            'viewerName' => (string)$caller['player_name'],
                            'startTeamMoves' => $teamMoves,
                            'startedTs' => $nowTs,
                        ];
                    } elseif ($kind === 'close_peek') {
                        if (is_array($coopRoom['activePeek']) && (int)($coopRoom['activePeek']['viewerSlot'] ?? 0) === (int)$caller['player_slot']) {
                            $coopRoom['activePeek'] = null;
                        }
                    }
                }

                $nextFilled = isset($input['filledCount']) ? max(0, min(81, (int)$input['filledCount'])) : (int)$caller['filled_count'];
                $nextFinished = (((int)$caller['is_finished']) === 1 || !empty($input['isFinished'])) ? 1 : 0;
                $sharedHearts = max(0, $maxHearts - $callerCoop['strikesMade'] - $partnerCoop['strikesMade']);
                $totalBonusSec = $callerCoop['bonusSec'] + $partnerCoop['bonusSec'];
                $elapsedSec = $coopRoom['matchStartedTs'] > 0 ? max(0, $nowTs - $coopRoom['matchStartedTs']) : 0;
                $remainingSec = max(0, $timerSec + $totalBonusSec - $elapsedSec);

                GameDB::query(
                    'UPDATE 5025241164_sudoverse_players
                     SET custom_board_json = ?, filled_count = ?, hearts_left = ?, is_finished = ?, last_seen_ts = ?
                     WHERE id = ?',
                    [json_encode($callerCoop), $nextFilled, $sharedHearts, $nextFinished, $nowTs, (int)$caller['id']]
                );

                [$room, $players] = fetchRoomAndPlayers($roomCode);
                $bothFinished = count($players) === 2
                    && ((int)$players[0]['is_finished']) === 1
                    && ((int)$players[1]['is_finished']) === 1;

                if ($bothFinished) {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms
                         SET status = ?, boards_json = ?, winner_slot = 1, win_reason = ?, updated_ts = ?
                         WHERE room_code = ?',
                        ['finished', json_encode($coopRoom), 'bomb_defused', $nowTs, $roomCode]
                    );
                } elseif ($sharedHearts <= 0) {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms
                         SET status = ?, boards_json = ?, winner_slot = 0, win_reason = ?, updated_ts = ?
                         WHERE room_code = ?',
                        ['finished', json_encode($coopRoom), 'hearts_depleted', $nowTs, $roomCode]
                    );
                } elseif ($remainingSec <= 0) {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms
                         SET status = ?, boards_json = ?, winner_slot = 0, win_reason = ?, updated_ts = ?
                         WHERE room_code = ?',
                        ['finished', json_encode($coopRoom), 'timer_expired', $nowTs, $roomCode]
                    );
                } else {
                    GameDB::query(
                        'UPDATE 5025241164_sudoverse_rooms
                         SET boards_json = ?, updated_ts = ?
                         WHERE room_code = ?',
                        [json_encode($coopRoom), $nowTs, $roomCode]
                    );
                }

                [$room, $players] = fetchRoomAndPlayers($roomCode);
                sendJson(buildStateResponse($room, $players, (int)$caller['player_slot']));
                break;
            }

            if ($status === 'playing' && $hasProgressPayload) {
                $config = json_decode((string)$room['config_json'], true);
                $maxHearts = is_array($config) && isset($config['maxHearts']) ? (int)$config['maxHearts'] : 5;
                $boardCount = is_array($config) && isset($config['boardCount']) ? (int)$config['boardCount'] : 1;

                // Handle Mode 3: SABOTAGE backpack & power-up actions
                if ($modeStr === 'sabotage') {
                    $allowedIds = validPowerUpIds();
                    $callerState = parseSabotageState($caller['custom_board_json'] ?? null);
                    $opponentRow = null;
                    foreach ($players as $pRow) {
                        if ((int)$pRow['player_slot'] !== (int)$caller['player_slot']) {
                            $opponentRow = $pRow;
                            break;
                        }
                    }
                    $oppState = $opponentRow ? parseSabotageState($opponentRow['custom_board_json'] ?? null) : defaultSabotageState();
                    $oppDirty = false;
                    $callerDirty = false;

                    if (isset($input['sabotageSync']) && is_array($input['sabotageSync'])) {
                        $sync = $input['sabotageSync'];
                        $ackPilferId = isset($sync['ackPilferId']) && is_string($sync['ackPilferId']) ? $sync['ackPilferId'] : '';
                        $pendingPilferId = is_array($callerState['pilferNotice']) && isset($callerState['pilferNotice']['id'])
                            ? (string)$callerState['pilferNotice']['id']
                            : '';

                        if (isset($sync['backpack']) && is_array($sync['backpack'])) {
                            if ($pendingPilferId === '' || $pendingPilferId === $ackPilferId) {
                                $cleanPack = [];
                                foreach ($sync['backpack'] as $pid) {
                                    if (is_string($pid) && in_array($pid, $allowedIds, true) && count($cleanPack) < 2) {
                                        $cleanPack[] = $pid;
                                    }
                                }
                                $callerState['backpack'] = $cleanPack;
                                $callerDirty = true;
                            }
                        }
                        if (array_key_exists('activeSabotage', $sync)) {
                            $callerState['activeSabotage'] = is_array($sync['activeSabotage']) ? $sync['activeSabotage'] : null;
                            $callerDirty = true;
                        }
                        if (isset($sync['shieldUntilTs'])) {
                            $callerState['shieldUntilTs'] = max(0, (int)$sync['shieldUntilTs']);
                            $callerDirty = true;
                        }
                    }

                    if (isset($input['sabotageAction']) && is_array($input['sabotageAction']) && $opponentRow) {
                        $act = $input['sabotageAction'];
                        $actKind = isset($act['kind']) && is_string($act['kind']) ? $act['kind'] : '';
                        $actId = isset($act['id']) && is_string($act['id']) && $act['id'] !== ''
                            ? substr($act['id'], 0, 48)
                            : ('sab-' . bin2hex(random_bytes(4)));

                        if ($actKind === 'cast_sabotage') {
                            $sabType = isset($act['type']) && is_string($act['type']) ? $act['type'] : '';
                            $sabCat = isset($act['category']) && is_string($act['category']) ? $act['category'] : 'time';
                            if (in_array($sabType, $allowedIds, true)) {
                                $oppState['incomingSabotage'] = [
                                    'id' => $actId,
                                    'type' => $sabType,
                                    'category' => $sabCat === 'step' ? 'step' : 'time',
                                    'durationSec' => isset($act['durationSec']) ? max(0, min(60, (int)$act['durationSec'])) : 30,
                                    'stepsRequired' => isset($act['stepsRequired']) ? max(0, min(10, (int)$act['stepsRequired'])) : 0,
                                    'caster' => (string)$caller['player_name'],
                                    'issuedTs' => $nowTs,
                                ];
                                $oppDirty = true;
                            }
                        } elseif ($actKind === 'cast_chrono_freeze') {
                            $oppState['incomingChrono'] = [
                                'id' => $actId,
                                'freezeSec' => 20,
                                'caster' => (string)$caller['player_name'],
                                'issuedTs' => $nowTs,
                            ];
                            $oppDirty = true;
                        } elseif ($actKind === 'cast_pilfer') {
                            if (count($oppState['backpack']) === 0) {
                                $pilferResult = [
                                    'id' => $actId,
                                    'success' => false,
                                    'reason' => 'empty',
                                ];
                            } else {
                                $pickIdx = random_int(0, count($oppState['backpack']) - 1);
                                $stolenType = (string)$oppState['backpack'][$pickIdx];
                                array_splice($oppState['backpack'], $pickIdx, 1);
                                $oppState['pilferNotice'] = [
                                    'id' => $actId,
                                    'stolenType' => $stolenType,
                                    'thief' => (string)$caller['player_name'],
                                    'issuedTs' => $nowTs,
                                ];
                                $oppDirty = true;

                                // Replace backpack_pilfer in caller's backpack with stolenType
                                $replaced = false;
                                foreach ($callerState['backpack'] as $bi => $bVal) {
                                    if ($bVal === 'backpack_pilfer') {
                                        $callerState['backpack'][$bi] = $stolenType;
                                        $replaced = true;
                                        break;
                                    }
                                }
                                if (!$replaced && count($callerState['backpack']) < 2) {
                                    $callerState['backpack'][] = $stolenType;
                                }
                                $callerDirty = true;
                                $pilferResult = [
                                    'id' => $actId,
                                    'success' => true,
                                    'stolenType' => $stolenType,
                                ];
                            }
                        }
                    }

                    if ($callerDirty) {
                        GameDB::query(
                            'UPDATE 5025241164_sudoverse_players SET custom_board_json = ? WHERE id = ?',
                            [json_encode($callerState), (int)$caller['id']]
                        );
                    }
                    if ($oppDirty && $opponentRow) {
                        GameDB::query(
                            'UPDATE 5025241164_sudoverse_players SET custom_board_json = ? WHERE id = ?',
                            [json_encode($oppState), (int)$opponentRow['id']]
                        );
                    }
                }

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

            $resp = buildStateResponse($room, $players, (int)$caller['player_slot']);
            if ($pilferResult !== null) {
                $resp['pilferResult'] = $pilferResult;
            }
            sendJson($resp);
            break;
        }

        default:
            sendError('Unknown API action.', 400);
    }
} catch (Throwable $err) {
    sendError('Server error processing request.', 500);
}
