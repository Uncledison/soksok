# 쏙쏙 (Soksok) — 하루 한 편 끊어 읽기

초등 문해력·끊어 읽기 웹앱 **쏙쏙** v3입니다.
승인된 모바일 1화면 시안을 그대로 옮겨, **Vite + React + TypeScript** 정적 번들로 동작합니다(외부 백엔드 없음, 진행도는 `localStorage` 저장).

- 모바일 390×844 1화면 무스크롤 (`100dvh`, 안전 영역 대응)
- 데스크톱에서는 중앙 모바일 프레임(390×844)으로 표시
- 웹폰트: Pretendard Variable(CDN) + Noto Sans KR 폴백

## 실행

```bash
npm install
npm run dev       # 개발 서버
npm run build     # 타입 검사 + 프로덕션 빌드 (dist/)
npm run preview   # 빌드 결과 미리보기 (127.0.0.1:4173)
```

Vercel에서는 별도 설정 없이 `npm run build` → `dist` 로 바로 배포됩니다.

## 콘텐츠 (전래동화 10편 · 편당 14문장)

| DAY | id | 제목 | 문장 | 장면 삽화 |
| --- | --- | --- | --- | --- |
| 1 | `heungbu-nolbu` | 흥부와 놀부 | 14 | 3 (`heungbu` · `heungbu-box` · `heungbu-goblin`) |
| 2 | `sun-and-moon` | 해와 달이 된 오누이 | 14 | 3 (`sunmoon-family` · `sunmoon-tiger` · `sunmoon`) |
| 3 | `hare-and-tortoise` | 토끼와 거북이 (이솝 우화) | 14 | 3 (`turtle-tease` · `turtle-race` · `turtle`) |
| 4 | `fairy-and-woodcutter` | 선녀와 나무꾼 | 14 | 2 (`fairy-bath` · `fairy-sky`) |
| 5 | `kongjwi-patjwi` | 콩쥐팥쥐 | 14 | 2 (`kongjwi-jar` · `kongjwi-prince`) |
| 6 | `lump-old-man` | 혹부리 영감 | 14 | 2 (`lump-goblins` · `lump-two-men`) |
| 7 | `gold-axe` | 금도끼 은도끼 | 14 | 2 (`gold-axe-pond` · `gold-axe-greedy`) |
| 8 | `kind-brothers` | 의좋은 형제 | 14 | 2 (`brothers-farm` · `brothers-night`) |
| 9 | `shim-cheong` | 심청전 | 14 | 2 (`shimcheong-sea` · `shimcheong-reunion`) |
| 10 | `rabbit-and-dragon` | 별주부전 | 14 | 2 (`rabbit-dragon-palace` · `rabbit-moon-cliff`) |

- 삽화는 모두 파스텔 3D 클레이 디오라마 톤, **960×540 WebP**(`public/images/`, 글자·말풍선 없음).
- 각 편 확인 퀴즈 2문항(객관식 1 + 본문 근거 덩어리 터치 1).
- 나레이션: **`ko-KR-SunHiNeural`**(선히 · 여성) MP3 140개(`public/audio/{storyId}/s{index}.mp3`, 총 약 3.8MB, 약 11분 분량) + 단어 경계 타임스탬프(`public/audio/timings.json`, `src/data/audioTimings.ts`).

## 기능

### 홈
- `쏙쏙` 타이틀 · `하루 한 편 끊어 읽기` 부제
- 완료 스탬프 `N / 10` 박스(도트 10개)와 세로 스크롤 10편 카드 목록
- 카드 표시: `읽는 중`(진행 문장 수, 완료 전) / 완료 체크 / `정확도 XX%`(직접 끊기 최고 정답률 배지)

### 읽기 화면
- 상단: `‹` 뒤로가기 | `DAY N · 갈래` 배지 + 제목 | 진행률 `1 / 14`
- 장면 삽화: 문장이 넘어갈 때 `sceneImage`가 붙은 지점에서 부드럽게 크로스페이드 전환 + 장면 라벨 칩
- 3모드 탭
  - **색깔 읽기**: 의미 단위 4색(언제·어디서 `#4A90E2` · 누가 `#E87A3E` · 무엇을 `#38A169` · 어쨌다 `#8B5CF6`) 컬러 + 밑줄 + `/` 구분. 활성 덩어리는 노란 형광펜으로 강조(레이아웃 시프트 0px). 덩어리를 탭하면 그 구간만 재생.
  - **직접 끊기**: 어절 사이 점선 슬롯을 눌러 `/`를 긋는 게임. 맞추면 빨간 `/` + 효과음, 틀리면 카드 흔들림 + 힌트. 전부 맞추면 `끊어 읽기 성공!(정확도 XX%)` + 컨페티와 함께 **`다음 문장 ›`(마지막은 `확인 퀴즈 ›`) 큰 버튼**·`‹ 이전` 버튼이 뜨고, 하단 `다음 ›`도 강조되며 다음 문장에서도 `직접 끊기` 모드가 유지됩니다.
  - **그냥 읽기**: 색·밑줄·슬래시 없는 원문 독서.
- 하단 컨트롤: `느리게` | `▶ 듣기`(정지) | `다음 ›`(마지막 문장은 `확인 퀴즈 ›`)
- `연속 듣기` ON이면 문장이 끝난 뒤 다음 문장을 자동 재생하고, 다음 문장 MP3를 미리 불러 둡니다(preload).

### 잠자리 슬립 타이머
- 삽화 우상단 `🌙` 버튼 → `꺼짐 / 10분 / 20분 / 30분 / 이 이야기 끝나면`
- 활성 시 남은 시간(`9:42`) 표시, 종료 5초 전부터 `audio.volume`을 1.0 → 0.0으로 페이드아웃 후 정지하고 `잘 자요! 타이머가 끝났어요` 토스트 → 볼륨 1.0 복구
- `이 이야기 끝나면`: 마지막 문장 재생이 끝나면 자동 해제 + `이야기가 끝났어요. 잘 자요!`

### 잠금화면 컨트롤 (Media Session API)
- `MediaMetadata`: 제목(동화 제목) · 아티스트 `쏙쏙 · 선히 선생님` · 앨범 `DAY N · 갈래` · 아트워크(현재 장면 삽화)
- 액션 핸들러: `play` · `pause` · `previoustrack`(이전 문장) · `nexttrack`(다음 문장)

### 정답률 통계 (`localStorage`)
| 키 | 내용 |
| --- | --- |
| `soksok.stamps.v1` | 완료한 이야기 id 목록 |
| `soksok.progress.v1` | 이야기별 읽던 문장 인덱스(이어 읽기) |
| `soksok.stats.v1` | 이야기별 직접 끊기 집계: 시도/정답 횟수, 첫 시도 정답 슬롯, 최고·최근 정확도, 성공 문장 수 |

- 홈 카드 배지: `정확도 XX%`(문장별 최고 정확도)
- 완료 화면: `모은 스탬프 N / 10` + (직접 끊기를 했으면) `끊어 읽기 정확도 XX%` + `첫 시도 정답 N개`

### 확인 퀴즈 & 클리어
- 문제 1 (누가/왜 객관식) → 문제 2 (본문 근거 덩어리 터치)
- 정답 시 통통 효과음, 오답은 부드러운 흔들림 + 다시 시도
- 완료: 경량 캔버스 컨페티 + 스탬프 저장 + `[처음으로] [다시 읽기] [다음 이야기]`

## TTS 생성 (`scripts/generate_tts.py`)

```bash
pip install edge-tts
python3 scripts/generate_tts.py               # 전체 140문장
python3 scripts/generate_tts.py --only gold-axe,shim-cheong --partial --cache scripts/.tts_cache_g.json
python3 scripts/generate_tts.py --merge       # --partial 조각들을 합쳐 최종 파일 생성
```

- `stories.ts`에서 `s(...)` / `scene(...)` 문장의 `c('...')` 덩어리를 읽어 문장별 MP3를 합성하고, `WordBoundary` 이벤트로 덩어리별 `[startMs, endMs]`를 저장합니다.
- 텍스트·덩어리·음성이 같으면 캐시(`scripts/.tts_cache.json`)로 건너뜁니다.

## 폴더 구조

```
soksok/
├─ public/images/            동화 장면 삽화 23장 (960×540 WebP)
├─ public/audio/             이야기별 MP3 140개 + timings.json
├─ src/
│  ├─ data/stories.ts        동화 10편 데이터 + 스키마 (새 이야기 추가 지점)
│  ├─ data/audioTimings.ts   자동 생성 타임스탬프
│  ├─ lib/speech.ts          Web Speech API 낭독(MP3 실패 시 폴백)
│  ├─ lib/sound.ts           Web Audio 효과음
│  ├─ lib/storage.ts         스탬프 · 진행 위치 · 직접 끊기 정답률 localStorage
│  ├─ components/            HomeScreen · ReadingScreen · QuizScreen · DoneScreen · TopBar · Confetti · Icons
│  ├─ App.tsx                화면 전환(home → read → quiz → done)
│  └─ styles.css             시안 톤·레이아웃 스타일
├─ scripts/generate_tts.py   SunHi(선히) 뉴럴 TTS + 타임스탬프 생성기
└─ qa/                       Playwright QA 스크립트와 스크린샷(로컬 전용, git 제외)
```

## 새 이야기 추가하는 법 (`src/data/stories.ts`)

`STORIES` 배열에 `Story` 객체 하나만 더하면 홈 카드·읽기·퀴즈·스탬프가 자동으로 붙습니다.

```ts
{
  id: 'story-id',
  day: 11,
  category: '전래동화',
  title: '제목',
  subtitle: '짧은 한 줄',
  image: '/images/cover.webp',
  imageLabel: '삽화 라벨 칩',
  sentences: [
    // 첫 문장에만 scene(image, label)로 장면 전환 지점을 표시
    scene('/images/cover.webp', '장면 라벨', c('어느 봄날,', 'when'), c('주인공이', 'who'), c('무엇을', 'what'), c('했어요.', 'act')),
    s(c('그다음 문장은', 'when'), c('앞 장면을', 'what'), c('이어 받아요.', 'act')),
    // ... 12~14문장
  ],
  quiz: {
    choice: { prompt: '질문', options: ['보기1', '보기2', '보기3'], answer: 1 },
    tap: { prompt: '질문', options: [ { text: '정답 덩어리', role: 'act' }, /* 3개 더 */ ], answer: 0 },
  },
}
```

- `role`: `when`(언제·어디서) · `who`(누가) · `what`(무엇을) · `act`(어쨌다)
- `chunks` 경계마다 `/`가 그어지고, 덩어리 안의 어절 사이는 끊지 않습니다(직접 끊기 게임의 정답이 됩니다).
- 넣은 뒤 `python3 scripts/generate_tts.py`(캐시에 없는 문장만 합성) 후 `npm run build`로 타입 확인.
