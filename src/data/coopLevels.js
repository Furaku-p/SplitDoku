/**
 * SUDO-VERSE 9x9 — Complete Pre-Verified 20-Level 2-Player Co-Op Campaign
 * Generated & mathematically verified by scripts/generateCoopLevels.mjs.
 * - Exact 10 Normal & 10 Mirror levels (Lv 01 Normal, Lv 02 Mirror, Lv 03–20 non-alternating).
 * - Piercing cross-board line segments (Thermo, Arrow, Palindrome, Between, Whispers) & split Killer cages.
 * - Single-cell / paired two-sided clues (XV, Kropki, Even/Odd): Solo visual on owner + rainbow ring on partner.
 */

export const COOP_PHASES = [
  { id: 1, name: 'Phase 1 — Onboarding Board Types & Single-Cell Links' },
  { id: 2, name: 'Phase 2 — Piercing Line & Split Cage Variants' },
  { id: 3, name: 'Phase 3 — Hybrid 2-Variant Combinations' },
  { id: 4, name: 'Phase 4 — Endgame Hybrid 3-Variant Combinations' },
];

export const COOP_LEVELS = [
  {
    "id": 1,
    "code": "COOP-01",
    "phase": 1,
    "title": "First Contact",
    "boardType": "normal",
    "variants": [
      "classic"
    ],
    "timerSec": 420,
    "isCustom": false,
    "p1": {
      "givens": "300002000000000508020079000008007000000105072000030001000608000000700100680024037",
      "solution": "316852794497361528825479613158247369963185472274936851739618245542793186681524937",
      "variants": {},
      "crossClues": {}
    },
    "p2": {
      "givens": "900105000000387400000004001009000340400000072010003000000000000027460900004000230",
      "solution": "946125783251387496873694521569271348438956172712843659195732864327468915684519237",
      "variants": {},
      "crossClues": {}
    }
  },
  {
    "id": 2,
    "code": "COOP-02",
    "phase": 1,
    "title": "Split Reality",
    "boardType": "mirror",
    "variants": [
      "classic"
    ],
    "timerSec": 420,
    "isCustom": false,
    "p1": {
      "givens": "000000000000060000000000000000307020006000000003000000000000000008000006500000270",
      "solution": "649718532325964718187532964491387625256149387873625149732456891918273456564891273",
      "variants": {},
      "crossClues": {}
    },
    "p2": {
      "givens": "000000000000900008107002000000080000050040000000000000000000000000000450000001000",
      "solution": "649718532325964718187532964491387625256149387873625149732456891918273456564891273",
      "variants": {},
      "crossClues": {}
    }
  },
  {
    "id": 3,
    "code": "COOP-03",
    "phase": 1,
    "title": "Twin Digits",
    "boardType": "normal",
    "variants": [
      "xv"
    ],
    "timerSec": 450,
    "isCustom": false,
    "p1": {
      "givens": "510000009090800730000000080007001008000580003600030000000050407306000010400000065",
      "solution": "518367249294815736763492581937241658142586973685739124821653497356974812479128365",
      "variants": {},
      "crossClues": {
        "xv": [
          {
            "cell": 21,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 20,
            "role": "mystery"
          },
          {
            "cell": 58,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 28,
            "role": "mystery"
          },
          {
            "cell": 19,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 30,
            "role": "mystery"
          },
          {
            "cell": 3,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 11,
            "role": "mystery"
          }
        ]
      }
    },
    "p2": {
      "givens": "015000089080000000240600500000800037508000400000020000000000004473060901009070000",
      "solution": "315742689986513742247689513624895137598137426731426895862951374473268951159374268",
      "variants": {},
      "crossClues": {
        "xv": [
          {
            "cell": 21,
            "role": "mystery"
          },
          {
            "cell": 20,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 58,
            "role": "mystery"
          },
          {
            "cell": 28,
            "type": "V",
            "role": "owner"
          },
          {
            "cell": 19,
            "role": "mystery"
          },
          {
            "cell": 30,
            "type": "X",
            "role": "owner"
          },
          {
            "cell": 3,
            "role": "mystery"
          },
          {
            "cell": 11,
            "type": "X",
            "role": "owner"
          }
        ]
      }
    }
  },
  {
    "id": 4,
    "code": "COOP-04",
    "phase": 1,
    "title": "Ratio Check",
    "boardType": "normal",
    "variants": [
      "kropki"
    ],
    "timerSec": 450,
    "isCustom": false,
    "p1": {
      "givens": "009040010810000005200000700500001986021000000900000000050000000000152038600400002",
      "solution": "769245813813769245245813769574321986321986574986574321152638497497152638638497152",
      "variants": {},
      "crossClues": {
        "kropki": [
          {
            "cell": 66,
            "type": "black",
            "role": "owner"
          },
          {
            "cell": 80,
            "role": "mystery"
          },
          {
            "cell": 46,
            "type": "black",
            "role": "owner"
          },
          {
            "cell": 4,
            "role": "mystery"
          },
          {
            "cell": 65,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 44,
            "role": "mystery"
          },
          {
            "cell": 34,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 3,
            "role": "mystery"
          }
        ]
      }
    },
    "p2": {
      "givens": "000030040800500000000000209257003400000000570009002000500080000106000700402005860",
      "solution": "925137648864529317731468259257813496318946572649752183573681924186294735492375861",
      "variants": {},
      "crossClues": {
        "kropki": [
          {
            "cell": 66,
            "role": "mystery"
          },
          {
            "cell": 80,
            "type": "black",
            "role": "owner"
          },
          {
            "cell": 46,
            "role": "mystery"
          },
          {
            "cell": 4,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 65,
            "role": "mystery"
          },
          {
            "cell": 44,
            "type": "black",
            "role": "owner"
          },
          {
            "cell": 34,
            "role": "mystery"
          },
          {
            "cell": 3,
            "type": "black",
            "role": "owner"
          }
        ]
      }
    }
  },
  {
    "id": 5,
    "code": "COOP-05",
    "phase": 2,
    "title": "Thermal Bridge",
    "boardType": "mirror",
    "variants": [
      "thermo"
    ],
    "timerSec": 480,
    "isCustom": false,
    "p1": {
      "givens": "000000008200000000080000003000004000000280400001000000000000307000068000000000000",
      "solution": "517392648239846571684175293928614735753289416461537982896451327372968154145723869",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "start",
            "path": [
              24,
              34
            ]
          },
          {
            "id": "T2",
            "role": "start",
            "path": [
              60,
              70
            ]
          },
          {
            "id": "T3",
            "role": "start",
            "path": [
              61,
              71
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000000046000604070000000000000000009000060000000000000020000900000000000000",
      "solution": "517392648239846571684175293928614735753289416461537982896451327372968154145723869",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "end",
            "path": [
              33,
              41
            ]
          },
          {
            "id": "T2",
            "role": "end",
            "path": [
              67,
              68
            ]
          },
          {
            "id": "T3",
            "role": "end",
            "path": [
              6,
              16
            ]
          }
        ]
      }
    }
  },
  {
    "id": 6,
    "code": "COOP-06",
    "phase": 2,
    "title": "Reflection Line",
    "boardType": "mirror",
    "variants": [
      "palindrome"
    ],
    "timerSec": 480,
    "isCustom": false,
    "p1": {
      "givens": "020000830500000000001380007900000300000000050000000200600000010010000000000000500",
      "solution": "729614835538297164461385927942561378873429651156738249685973412214856793397142586",
      "variants": {},
      "crossClues": {
        "palindromes": [
          {
            "id": "P1",
            "role": "start",
            "path": [
              11,
              2
            ]
          },
          {
            "id": "P2",
            "role": "start",
            "path": [
              80,
              79
            ]
          },
          {
            "id": "P3",
            "role": "start",
            "path": [
              70,
              71
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000000000000000000000000000000070000000006008040080070000000000003000000000",
      "solution": "729614835538297164461385927942561378873429651156738249685973412214856793397142586",
      "variants": {},
      "crossClues": {
        "palindromes": [
          {
            "id": "P1",
            "role": "end",
            "path": [
              57,
              66
            ]
          },
          {
            "id": "P2",
            "role": "end",
            "path": [
              55,
              54
            ]
          },
          {
            "id": "P3",
            "role": "end",
            "path": [
              49,
              41
            ]
          }
        ]
      }
    }
  },
  {
    "id": 7,
    "code": "COOP-07",
    "phase": 2,
    "title": "Arrow Across",
    "boardType": "normal",
    "variants": [
      "arrow"
    ],
    "timerSec": 510,
    "isCustom": false,
    "p1": {
      "givens": "009000000300500020008296000006000000480000006000702003010000030000300804702008000",
      "solution": "629473158347581629158296347276834591483915276591762483814659732965327814732148965",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "bulb",
            "path": [
              64,
              73
            ]
          },
          {
            "id": "A2",
            "role": "bulb",
            "path": [
              17,
              25
            ]
          },
          {
            "id": "A3",
            "role": "bulb",
            "path": [
              60,
              51
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000205040860090000000000090300060809400000020000100000000002356000000000091000407",
      "solution": "179235648864791235523648791312564879456879123987123564748912356635487912291356487",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "shaft",
            "path": [
              71,
              70
            ]
          },
          {
            "id": "A2",
            "role": "shaft",
            "path": [
              20,
              19
            ]
          },
          {
            "id": "A3",
            "role": "shaft",
            "path": [
              59,
              58
            ]
          }
        ]
      }
    }
  },
  {
    "id": 8,
    "code": "COOP-08",
    "phase": 2,
    "title": "In Between",
    "boardType": "mirror",
    "variants": [
      "between"
    ],
    "timerSec": 510,
    "isCustom": false,
    "p1": {
      "givens": "000000000900000400000003000000209000006000000000000060000000005054600000000000008",
      "solution": "435981726918726453762453981841269537296537814573814269689372145154698372327145698",
      "variants": {},
      "crossClues": {
        "betweens": [
          {
            "id": "B1",
            "role": "start",
            "path": [
              30,
              22
            ]
          },
          {
            "id": "B2",
            "role": "start",
            "path": [
              68,
              77
            ]
          },
          {
            "id": "B3",
            "role": "start",
            "path": [
              10,
              2
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000010020000000400080000000007000000800000010009600070000100000000000000000",
      "solution": "435981726918726453762453981841269537296537814573814269689372145154698372327145698",
      "variants": {},
      "crossClues": {
        "betweens": [
          {
            "id": "B1",
            "role": "end",
            "path": [
              76,
              68
            ]
          },
          {
            "id": "B2",
            "role": "end",
            "path": [
              39,
              29
            ]
          },
          {
            "id": "B3",
            "role": "end",
            "path": [
              16,
              25
            ]
          }
        ]
      }
    }
  },
  {
    "id": 9,
    "code": "COOP-09",
    "phase": 2,
    "title": "Silent Whisper",
    "boardType": "normal",
    "variants": [
      "whispers"
    ],
    "timerSec": 540,
    "isCustom": false,
    "p1": {
      "givens": "050007010008030000000200070004308060090000001013000020007084030000900000060005000",
      "solution": "952847613748631295136259874274318569695472381813596427527184936481963752369725148",
      "variants": {},
      "crossClues": {
        "whispers": [
          {
            "id": "W1",
            "role": "start",
            "path": [
              59,
              49
            ]
          },
          {
            "id": "W2",
            "role": "start",
            "path": [
              58,
              57
            ]
          },
          {
            "id": "W3",
            "role": "start",
            "path": [
              23,
              15
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000200978000541000000000109000000350006000000189020000000086000203000043007",
      "solution": "897415632263978415541632978672189354918354726435726189324867591786591243159243867",
      "variants": {},
      "crossClues": {
        "whispers": [
          {
            "id": "W1",
            "role": "end",
            "path": [
              11,
              1
            ]
          },
          {
            "id": "W2",
            "role": "end",
            "path": [
              48,
              49
            ]
          },
          {
            "id": "W3",
            "role": "end",
            "path": [
              74,
              75
            ]
          }
        ]
      }
    }
  },
  {
    "id": 10,
    "code": "COOP-10",
    "phase": 2,
    "title": "Split Vault",
    "boardType": "normal",
    "variants": [
      "killer"
    ],
    "timerSec": 540,
    "isCustom": false,
    "p1": {
      "givens": "000278090400050000007000010900000006050000000004002078001007000080010000002003540",
      "solution": "615278493493156827827934615978341256256789134134562978541627389389415762762893541",
      "variants": {},
      "crossClues": {
        "cages": [
          {
            "id": "K1",
            "role": "p1",
            "cells": [
              0,
              1
            ],
            "sum": 22
          },
          {
            "id": "K2",
            "role": "p1",
            "cells": [
              36,
              37
            ],
            "sum": 17
          },
          {
            "id": "K3",
            "role": "p1",
            "cells": [
              52,
              61
            ],
            "sum": 18
          },
          {
            "id": "K4",
            "role": "p1",
            "cells": [
              66,
              67
            ],
            "sum": 13
          }
        ]
      }
    },
    "p2": {
      "givens": "280000309000690000000027000356000100090200000001000007000000000172000008000309001",
      "solution": "287154369514693782963827415356978124798241653421536897839712546172465938645389271",
      "variants": {},
      "crossClues": {
        "cages": [
          {
            "id": "K1",
            "role": "p2",
            "cells": [
              18,
              19
            ],
            "sum": 22
          },
          {
            "id": "K2",
            "role": "p2",
            "cells": [
              55,
              64
            ],
            "sum": 17
          },
          {
            "id": "K3",
            "role": "p2",
            "cells": [
              58,
              59
            ],
            "sum": 18
          },
          {
            "id": "K4",
            "role": "p2",
            "cells": [
              43,
              44
            ],
            "sum": 13
          }
        ]
      }
    }
  },
  {
    "id": 11,
    "code": "COOP-11",
    "phase": 3,
    "title": "Zipper Lock",
    "boardType": "mirror",
    "variants": [
      "zipper",
      "xv"
    ],
    "timerSec": 540,
    "isCustom": false,
    "p1": {
      "givens": "000000000000004000000700030000000000009000600000000007380010000004000900000000005",
      "solution": "438925176176384592592761438217436859859172643643598217385219764764853921921647385",
      "variants": {
        "zippers": [
          [
            27,
            36,
            45
          ],
          [
            25,
            26,
            34
          ],
          [
            20,
            19,
            29
          ]
        ]
      },
      "crossClues": {
        "xv": [
          {
            "a": 17,
            "b": 26,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 54,
            "b": 63,
            "role": "mystery"
          },
          {
            "a": 1,
            "b": 10,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 50,
            "b": 51,
            "role": "mystery"
          },
          {
            "a": 27,
            "b": 36,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 14,
            "b": 23,
            "role": "mystery"
          },
          {
            "a": 57,
            "b": 66,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 23,
            "b": 24,
            "role": "mystery"
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000000300000000061000010400000050000000000000010000000000000003000000000000",
      "solution": "438925176176384592592761438217436859859172643643598217385219764764853921921647385",
      "variants": {
        "zippers": [
          [
            27,
            36,
            45
          ],
          [
            25,
            26,
            34
          ],
          [
            20,
            19,
            29
          ]
        ]
      },
      "crossClues": {
        "xv": [
          {
            "a": 17,
            "b": 26,
            "role": "mystery"
          },
          {
            "a": 54,
            "b": 63,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 1,
            "b": 10,
            "role": "mystery"
          },
          {
            "a": 50,
            "b": 51,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 27,
            "b": 36,
            "role": "mystery"
          },
          {
            "a": 14,
            "b": 23,
            "type": "V",
            "role": "owner"
          },
          {
            "a": 57,
            "b": 66,
            "role": "mystery"
          },
          {
            "a": 23,
            "b": 24,
            "type": "V",
            "role": "owner"
          }
        ]
      }
    }
  },
  {
    "id": 12,
    "code": "COOP-12",
    "phase": 3,
    "title": "1-9 Bread",
    "boardType": "mirror",
    "variants": [
      "sandwich",
      "evenodd"
    ],
    "timerSec": 570,
    "isCustom": false,
    "p1": {
      "givens": "000000000000045000010000050000400000400080000080200060500800000000000000000390000",
      "solution": "745918236623745189918623457239456871456187392187239564562874913391562748874391625",
      "variants": {},
      "crossClues": {
        "evenodd": [
          {
            "cell": 8,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 30,
            "role": "mystery"
          },
          {
            "cell": 35,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 48,
            "role": "mystery"
          },
          {
            "cell": 21,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 29,
            "role": "mystery"
          },
          {
            "cell": 61,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 74,
            "role": "mystery"
          },
          {
            "cell": 76,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 69,
            "role": "mystery"
          }
        ]
      }
    },
    "p2": {
      "givens": "000900000000000000000000000000006000000000000000000000002004000000062000000000000",
      "solution": "745918236623745189918623457239456871456187392187239564562874913391562748874391625",
      "variants": {},
      "crossClues": {
        "evenodd": [
          {
            "cell": 8,
            "role": "mystery"
          },
          {
            "cell": 30,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 35,
            "role": "mystery"
          },
          {
            "cell": 48,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 21,
            "role": "mystery"
          },
          {
            "cell": 29,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 61,
            "role": "mystery"
          },
          {
            "cell": 74,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 76,
            "role": "mystery"
          },
          {
            "cell": 69,
            "parity": "odd",
            "role": "owner"
          }
        ]
      }
    }
  },
  {
    "id": 13,
    "code": "COOP-13",
    "phase": 3,
    "title": "Heated Cages",
    "boardType": "normal",
    "variants": [
      "thermo",
      "killer"
    ],
    "timerSec": 570,
    "isCustom": false,
    "p1": {
      "givens": "100000097000062850005000000000000000000701002608050000283040000000000000000080570",
      "solution": "162835497479162853835479126791628345354791682628354719283547961547916238916283574",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "start",
            "path": [
              33,
              34
            ]
          },
          {
            "id": "T2",
            "role": "start",
            "path": [
              67,
              75
            ]
          },
          {
            "id": "T3",
            "role": "start",
            "path": [
              29,
              37
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p1",
            "cells": [
              4,
              13
            ],
            "sum": 18
          },
          {
            "id": "K2",
            "role": "p1",
            "cells": [
              50,
              51
            ],
            "sum": 22
          },
          {
            "id": "K3",
            "role": "p1",
            "cells": [
              33,
              34
            ],
            "sum": 15
          },
          {
            "id": "K4",
            "role": "p1",
            "cells": [
              69,
              70
            ],
            "sum": 19
          }
        ]
      }
    },
    "p2": {
      "givens": "704008000300900006000150009000001005000000032003500680070010000000300400509000000",
      "solution": "794628351315947826862153749648231975957486132123579684476812593281395467539764218",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "end",
            "path": [
              48,
              57
            ]
          },
          {
            "id": "T2",
            "role": "end",
            "path": [
              55,
              64
            ]
          },
          {
            "id": "T3",
            "role": "end",
            "path": [
              3,
              12
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p2",
            "cells": [
              46,
              55
            ],
            "sum": 18
          },
          {
            "id": "K2",
            "role": "p2",
            "cells": [
              25,
              34
            ],
            "sum": 22
          },
          {
            "id": "K3",
            "role": "p2",
            "cells": [
              47,
              48
            ],
            "sum": 15
          },
          {
            "id": "K4",
            "role": "p2",
            "cells": [
              40,
              41
            ],
            "sum": 19
          }
        ]
      }
    }
  },
  {
    "id": 14,
    "code": "COOP-14",
    "phase": 3,
    "title": "Whispering Arrows",
    "boardType": "mirror",
    "variants": [
      "arrow",
      "whispers"
    ],
    "timerSec": 600,
    "isCustom": false,
    "p1": {
      "givens": "000000200000000000000000000600781000000060000000000094000008001000100000000000000",
      "solution": "967815243185324976234697158649781325352469817871532694426978531798153462513246789",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "bulb",
            "path": [
              45,
              36
            ]
          },
          {
            "id": "A2",
            "role": "bulb",
            "path": [
              3,
              11
            ]
          },
          {
            "id": "A3",
            "role": "bulb",
            "path": [
              22,
              21
            ]
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "start",
            "path": [
              9,
              0
            ]
          },
          {
            "id": "W2",
            "role": "start",
            "path": [
              59,
              49
            ]
          },
          {
            "id": "W3",
            "role": "start",
            "path": [
              73,
              63
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "900000000005300900000007008000000000000000000000002000400000000000050000003000009",
      "solution": "967815243185324976234697158649781325352469817871532694426978531798153462513246789",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "shaft",
            "path": [
              14,
              24
            ]
          },
          {
            "id": "A2",
            "role": "shaft",
            "path": [
              4,
              13
            ]
          },
          {
            "id": "A3",
            "role": "shaft",
            "path": [
              75,
              66
            ]
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "end",
            "path": [
              32,
              40
            ]
          },
          {
            "id": "W2",
            "role": "end",
            "path": [
              80,
              71
            ]
          },
          {
            "id": "W3",
            "role": "end",
            "path": [
              9,
              10
            ]
          }
        ]
      }
    }
  },
  {
    "id": 15,
    "code": "COOP-15",
    "phase": 3,
    "title": "Mirror Sandwich",
    "boardType": "mirror",
    "variants": [
      "palindrome",
      "sandwich"
    ],
    "timerSec": 600,
    "isCustom": false,
    "p1": {
      "givens": "000000009000000000060000000000000000003200005100300000000000040000000508000103000",
      "solution": "517436829289751634364928157872514963693287415145369782926875341431692578758143296",
      "variants": {},
      "crossClues": {
        "palindromes": [
          {
            "id": "P1",
            "role": "start",
            "path": [
              43,
              33
            ]
          },
          {
            "id": "P2",
            "role": "start",
            "path": [
              47,
              57
            ]
          },
          {
            "id": "P3",
            "role": "start",
            "path": [
              40,
              39
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "007006000000050030000000000000000000600080000000000000000070000000002000000000000",
      "solution": "517436829289751634364928157872514963693287415145369782926875341431692578758143296",
      "variants": {},
      "crossClues": {
        "palindromes": [
          {
            "id": "P1",
            "role": "end",
            "path": [
              67,
              75
            ]
          },
          {
            "id": "P2",
            "role": "end",
            "path": [
              10,
              0
            ]
          },
          {
            "id": "P3",
            "role": "end",
            "path": [
              22,
              23
            ]
          }
        ]
      }
    }
  },
  {
    "id": 16,
    "code": "COOP-16",
    "phase": 3,
    "title": "Zipper Between",
    "boardType": "normal",
    "variants": [
      "zipper",
      "between"
    ],
    "timerSec": 630,
    "isCustom": false,
    "p1": {
      "givens": "000000480005000000700000000050908061000000300000500000910020540600430000003080000",
      "solution": "129367485485291736736854129357948261894612357261573894918726543672435918543189672",
      "variants": {
        "zippers": [
          [
            38,
            37,
            28
          ],
          [
            8,
            7,
            16
          ],
          [
            12,
            21,
            20
          ]
        ]
      },
      "crossClues": {
        "betweens": [
          {
            "id": "B1",
            "role": "start",
            "path": [
              10,
              11
            ]
          },
          {
            "id": "B2",
            "role": "start",
            "path": [
              26,
              17
            ]
          },
          {
            "id": "B3",
            "role": "start",
            "path": [
              24,
              23
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "000000000020080000600000200002500100530000000900000304793000006050709000201000000",
      "solution": "375192468129684735648357219862543197534971682917826354793218546456739821281465973",
      "variants": {
        "zippers": [
          [
            60,
            59,
            67
          ],
          [
            24,
            23,
            22
          ],
          [
            17,
            8,
            16
          ]
        ]
      },
      "crossClues": {
        "betweens": [
          {
            "id": "B1",
            "role": "end",
            "path": [
              52,
              44
            ]
          },
          {
            "id": "B2",
            "role": "end",
            "path": [
              35,
              25
            ]
          },
          {
            "id": "B3",
            "role": "end",
            "path": [
              69,
              68
            ]
          }
        ]
      }
    }
  },
  {
    "id": 17,
    "code": "COOP-17",
    "phase": 4,
    "title": "Triad Core",
    "boardType": "normal",
    "variants": [
      "thermo",
      "kropki",
      "evenodd"
    ],
    "timerSec": 630,
    "isCustom": false,
    "p1": {
      "givens": "030000508740000000000032000000800004800200070010009000000000020081000900407000001",
      "solution": "132746598746598132598132746679853214853214679214679853965381427381427965427965381",
      "variants": {},
      "crossClues": {
        "kropki": [
          {
            "cell": 52,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 20,
            "role": "mystery"
          },
          {
            "cell": 25,
            "type": "black",
            "role": "owner"
          },
          {
            "cell": 2,
            "role": "mystery"
          },
          {
            "cell": 66,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 63,
            "role": "mystery"
          },
          {
            "cell": 70,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 40,
            "role": "mystery"
          }
        ],
        "evenodd": [
          {
            "cell": 9,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 76,
            "role": "mystery"
          },
          {
            "cell": 3,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 26,
            "role": "mystery"
          },
          {
            "cell": 45,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 43,
            "role": "mystery"
          },
          {
            "cell": 49,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 11,
            "role": "mystery"
          },
          {
            "cell": 53,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 30,
            "role": "mystery"
          }
        ],
        "thermos": [
          {
            "id": "T1",
            "role": "start",
            "path": [
              0,
              1
            ]
          },
          {
            "id": "T2",
            "role": "start",
            "path": [
              61,
              52
            ]
          },
          {
            "id": "T3",
            "role": "start",
            "path": [
              16,
              25
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "003000400510036000000500000009000280030800000072000000000480000090000070001002000",
      "solution": "263978451514236798987541326149653287635827914872194563726489135498315672351762849",
      "variants": {},
      "crossClues": {
        "kropki": [
          {
            "cell": 52,
            "role": "mystery"
          },
          {
            "cell": 20,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 25,
            "role": "mystery"
          },
          {
            "cell": 2,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 66,
            "role": "mystery"
          },
          {
            "cell": 63,
            "type": "white",
            "role": "owner"
          },
          {
            "cell": 70,
            "role": "mystery"
          },
          {
            "cell": 40,
            "type": "black",
            "role": "owner"
          }
        ],
        "evenodd": [
          {
            "cell": 9,
            "role": "mystery"
          },
          {
            "cell": 76,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 3,
            "role": "mystery"
          },
          {
            "cell": 26,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 45,
            "role": "mystery"
          },
          {
            "cell": 43,
            "parity": "odd",
            "role": "owner"
          },
          {
            "cell": 49,
            "role": "mystery"
          },
          {
            "cell": 11,
            "parity": "even",
            "role": "owner"
          },
          {
            "cell": 53,
            "role": "mystery"
          },
          {
            "cell": 30,
            "parity": "even",
            "role": "owner"
          }
        ],
        "thermos": [
          {
            "id": "T1",
            "role": "end",
            "path": [
              63,
              73
            ]
          },
          {
            "id": "T2",
            "role": "end",
            "path": [
              54,
              64
            ]
          },
          {
            "id": "T3",
            "role": "end",
            "path": [
              19,
              29
            ]
          }
        ]
      }
    }
  },
  {
    "id": 18,
    "code": "COOP-18",
    "phase": 4,
    "title": "Vault Whisper",
    "boardType": "mirror",
    "variants": [
      "killer",
      "whispers",
      "xv"
    ],
    "timerSec": 660,
    "isCustom": false,
    "p1": {
      "givens": "000070000000006017000000000001000000000560000050000030002000050000000100010800000",
      "solution": "635271984894356217127948365971483526348562791256719438762194853583627149419835672",
      "variants": {},
      "crossClues": {
        "xv": [
          {
            "a": 43,
            "b": 44,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 56,
            "b": 65,
            "role": "mystery"
          },
          {
            "a": 69,
            "b": 70,
            "type": "V",
            "role": "owner"
          },
          {
            "a": 73,
            "b": 74,
            "role": "mystery"
          },
          {
            "a": 36,
            "b": 45,
            "type": "V",
            "role": "owner"
          },
          {
            "a": 18,
            "b": 27,
            "role": "mystery"
          },
          {
            "a": 57,
            "b": 58,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 15,
            "b": 24,
            "role": "mystery"
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "start",
            "path": [
              68,
              67
            ]
          },
          {
            "id": "W2",
            "role": "start",
            "path": [
              69,
              60
            ]
          },
          {
            "id": "W3",
            "role": "start",
            "path": [
              5,
              6
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p1",
            "cells": [
              32,
              33
            ],
            "sum": 24
          },
          {
            "id": "K2",
            "role": "p1",
            "cells": [
              0,
              9
            ],
            "sum": 30
          },
          {
            "id": "K3",
            "role": "p1",
            "cells": [
              16,
              25
            ],
            "sum": 19
          },
          {
            "id": "K4",
            "role": "p1",
            "cells": [
              14,
              23
            ],
            "sum": 17
          }
        ]
      }
    },
    "p2": {
      "givens": "030000000090050000000000000000400000000000000000000000000090000000000000400000000",
      "solution": "635271984894356217127948365971483526348562791256719438762194853583627149419835672",
      "variants": {},
      "crossClues": {
        "xv": [
          {
            "a": 43,
            "b": 44,
            "role": "mystery"
          },
          {
            "a": 56,
            "b": 65,
            "type": "V",
            "role": "owner"
          },
          {
            "a": 69,
            "b": 70,
            "role": "mystery"
          },
          {
            "a": 73,
            "b": 74,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 36,
            "b": 45,
            "role": "mystery"
          },
          {
            "a": 18,
            "b": 27,
            "type": "X",
            "role": "owner"
          },
          {
            "a": 57,
            "b": 58,
            "role": "mystery"
          },
          {
            "a": 15,
            "b": 24,
            "type": "V",
            "role": "owner"
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "end",
            "path": [
              64,
              56
            ]
          },
          {
            "id": "W2",
            "role": "end",
            "path": [
              76,
              75
            ]
          },
          {
            "id": "W3",
            "role": "end",
            "path": [
              69,
              79
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p2",
            "cells": [
              27,
              28
            ],
            "sum": 24
          },
          {
            "id": "K2",
            "role": "p2",
            "cells": [
              42,
              43
            ],
            "sum": 30
          },
          {
            "id": "K3",
            "role": "p2",
            "cells": [
              30,
              31
            ],
            "sum": 19
          },
          {
            "id": "K4",
            "role": "p2",
            "cells": [
              15,
              16
            ],
            "sum": 17
          }
        ]
      }
    }
  },
  {
    "id": 19,
    "code": "COOP-19",
    "phase": 4,
    "title": "Quantum Arrow",
    "boardType": "normal",
    "variants": [
      "arrow",
      "palindrome",
      "sandwich"
    ],
    "timerSec": 660,
    "isCustom": false,
    "p1": {
      "givens": "009000100000000070007005000000308000900070402000000030600200000008060520500000004",
      "solution": "239786145154923876867415293425398761983671452716542938641259387378164529592837614",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "bulb",
            "path": [
              75,
              74
            ]
          },
          {
            "id": "A2",
            "role": "bulb",
            "path": [
              36,
              45
            ]
          },
          {
            "id": "A3",
            "role": "bulb",
            "path": [
              51,
              50
            ]
          }
        ],
        "palindromes": [
          {
            "id": "P1",
            "role": "start",
            "path": [
              80,
              70
            ]
          },
          {
            "id": "P2",
            "role": "start",
            "path": [
              14,
              22
            ]
          },
          {
            "id": "P3",
            "role": "start",
            "path": [
              2,
              12
            ]
          }
        ]
      }
    },
    "p2": {
      "givens": "280605000004000000000400080600100050000000000000003090009230060060900200000500000",
      "solution": "283675419914382675576419382697124853358796124421853796749231568865947231132568947",
      "variants": {},
      "crossClues": {
        "arrows": [
          {
            "id": "A1",
            "role": "shaft",
            "path": [
              49,
              59
            ]
          },
          {
            "id": "A2",
            "role": "shaft",
            "path": [
              30,
              22
            ]
          },
          {
            "id": "A3",
            "role": "shaft",
            "path": [
              32,
              24
            ]
          }
        ],
        "palindromes": [
          {
            "id": "P1",
            "role": "end",
            "path": [
              46,
              55
            ]
          },
          {
            "id": "P2",
            "role": "end",
            "path": [
              72,
              73
            ]
          },
          {
            "id": "P3",
            "role": "end",
            "path": [
              66,
              56
            ]
          }
        ]
      }
    }
  },
  {
    "id": 20,
    "code": "COOP-20",
    "phase": 4,
    "title": "OMEGA FINALE",
    "boardType": "mirror",
    "variants": [
      "killer",
      "thermo",
      "whispers"
    ],
    "timerSec": 720,
    "isCustom": false,
    "p1": {
      "givens": "000000000206000009000000016000010000050000002000000000001000000000000540000200000",
      "solution": "439126785216875439785349216362517894157984362894632157671458923923761548548293671",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "start",
            "path": [
              36,
              37
            ]
          },
          {
            "id": "T2",
            "role": "start",
            "path": [
              68,
              77
            ]
          },
          {
            "id": "T3",
            "role": "start",
            "path": [
              42,
              41
            ]
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "start",
            "path": [
              66,
              75
            ]
          },
          {
            "id": "W2",
            "role": "start",
            "path": [
              59,
              51
            ]
          },
          {
            "id": "W3",
            "role": "start",
            "path": [
              49,
              39
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p1",
            "cells": [
              65,
              74
            ],
            "sum": 15
          },
          {
            "id": "K2",
            "role": "p1",
            "cells": [
              44,
              53
            ],
            "sum": 19
          },
          {
            "id": "K3",
            "role": "p1",
            "cells": [
              40,
              49
            ],
            "sum": 21
          },
          {
            "id": "K4",
            "role": "p1",
            "cells": [
              42,
              43
            ],
            "sum": 14
          }
        ]
      }
    },
    "p2": {
      "givens": "000000080000000000780000200300000000000000000000632007000000000000000000000093000",
      "solution": "439126785216875439785349216362517894157984362894632157671458923923761548548293671",
      "variants": {},
      "crossClues": {
        "thermos": [
          {
            "id": "T1",
            "role": "end",
            "path": [
              67,
              76
            ]
          },
          {
            "id": "T2",
            "role": "end",
            "path": [
              79,
              71
            ]
          },
          {
            "id": "T3",
            "role": "end",
            "path": [
              7,
              17
            ]
          }
        ],
        "whispers": [
          {
            "id": "W1",
            "role": "end",
            "path": [
              18,
              10
            ]
          },
          {
            "id": "W2",
            "role": "end",
            "path": [
              2,
              1
            ]
          },
          {
            "id": "W3",
            "role": "end",
            "path": [
              65,
              74
            ]
          }
        ],
        "cages": [
          {
            "id": "K1",
            "role": "p2",
            "cells": [
              42,
              51
            ],
            "sum": 15
          },
          {
            "id": "K2",
            "role": "p2",
            "cells": [
              25,
              34
            ],
            "sum": 19
          },
          {
            "id": "K3",
            "role": "p2",
            "cells": [
              65,
              66
            ],
            "sum": 21
          },
          {
            "id": "K4",
            "role": "p2",
            "cells": [
              47,
              56
            ],
            "sum": 14
          }
        ]
      }
    }
  }
];

export const COOP_LEVEL_MAP = Object.fromEntries(COOP_LEVELS.map((lvl) => [lvl.id, lvl]));
