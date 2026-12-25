/** 자동 생성 — scripts/generate_tts.py (ko-KR-HyunsuNeural, WordBoundary) */
export type AudioSentenceTiming = { durationMs: number; chunks: [number, number][]; method?: string };
export type AudioTimings = Record<string, Record<string, AudioSentenceTiming>>;

export const AUDIO_TIMINGS: AudioTimings = {
  "heungbu-nolbu": {
    "s0": {
      "durationMs": 5376,
      "chunks": [
        [
          50,
          1500
        ],
        [
          1812,
          2737
        ],
        [
          2737,
          4000
        ],
        [
          4000,
          5376
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s1": {
      "durationMs": 3768,
      "chunks": [
        [
          50,
          775
        ],
        [
          775,
          1862
        ],
        [
          1862,
          3768
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s2": {
      "durationMs": 4296,
      "chunks": [
        [
          50,
          1124
        ],
        [
          1450,
          2387
        ],
        [
          2387,
          4296
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s3": {
      "durationMs": 4224,
      "chunks": [
        [
          50,
          1650
        ],
        [
          1962,
          2824
        ],
        [
          2825,
          4224
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s4": {
      "durationMs": 5280,
      "chunks": [
        [
          50,
          1274
        ],
        [
          1275,
          2312
        ],
        [
          2675,
          3825
        ],
        [
          3825,
          5280
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s5": {
      "durationMs": 4464,
      "chunks": [
        [
          50,
          912
        ],
        [
          912,
          1787
        ],
        [
          2275,
          3312
        ],
        [
          3312,
          4464
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    }
  },
  "sun-and-moon": {
    "s0": {
      "durationMs": 4944,
      "chunks": [
        [
          50,
          1212
        ],
        [
          1550,
          3187
        ],
        [
          3187,
          4944
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s1": {
      "durationMs": 4032,
      "chunks": [
        [
          50,
          812
        ],
        [
          1100,
          1775
        ],
        [
          1775,
          2487
        ],
        [
          2487,
          4032
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s2": {
      "durationMs": 4800,
      "chunks": [
        [
          50,
          812
        ],
        [
          1062,
          2199
        ],
        [
          2200,
          3162
        ],
        [
          3162,
          4800
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s3": {
      "durationMs": 4032,
      "chunks": [
        [
          50,
          775
        ],
        [
          775,
          1550
        ],
        [
          1550,
          2550
        ],
        [
          2550,
          4032
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s4": {
      "durationMs": 4032,
      "chunks": [
        [
          50,
          737
        ],
        [
          1025,
          1687
        ],
        [
          1687,
          2675
        ],
        [
          2675,
          4032
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s5": {
      "durationMs": 4776,
      "chunks": [
        [
          50,
          762
        ],
        [
          762,
          2812
        ],
        [
          2812,
          4776
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    }
  },
  "hare-and-tortoise": {
    "s0": {
      "durationMs": 4968,
      "chunks": [
        [
          50,
          1387
        ],
        [
          1675,
          3100
        ],
        [
          3100,
          3712
        ],
        [
          3712,
          4968
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s1": {
      "durationMs": 4464,
      "chunks": [
        [
          50,
          1387
        ],
        [
          1387,
          3137
        ],
        [
          3137,
          4464
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s2": {
      "durationMs": 4920,
      "chunks": [
        [
          50,
          1537
        ],
        [
          1862,
          2474
        ],
        [
          2475,
          3162
        ],
        [
          3162,
          4920
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s3": {
      "durationMs": 4248,
      "chunks": [
        [
          50,
          1625
        ],
        [
          1625,
          2587
        ],
        [
          2587,
          3062
        ],
        [
          3062,
          4248
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s4": {
      "durationMs": 4416,
      "chunks": [
        [
          50,
          637
        ],
        [
          637,
          1362
        ],
        [
          1362,
          2224
        ],
        [
          2225,
          3012
        ],
        [
          3012,
          4416
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    },
    "s5": {
      "durationMs": 3576,
      "chunks": [
        [
          50,
          962
        ],
        [
          962,
          2012
        ],
        [
          2012,
          3576
        ]
      ],
      "method": "WordBoundary(unmatched=0)"
    }
  }
};
