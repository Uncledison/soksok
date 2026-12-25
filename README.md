# 쏙쏙 (Soksok) — 하루 한 편 끊어 읽기

초등 문해력·끊어 읽기 웹앱 **쏙쏙** MVP v1입니다.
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

## 기능

### 홈
- `쏙쏙` 타이틀 · `하루 한 편 끊어 읽기` 부제
- 완료 스탬프 진행도(`0 / 3`)와 스탬프 점 3개
- `DAY 1 · 흥부와 놀부`, `DAY 2 · 해와 달이 된 오누이`, `DAY 3 · 토끼와 거북이` 카드 (완료 시 초록 체크 + `다시 읽기`)

### 읽기 화면
- 상단: `‹` 뒤로가기 | `DAY 1 · 전래동화` 배지 + 제목 | 진행률 `1 / 6`
- 3D 클레이 삽화 카드 + 좌하단 라벨 칩
- 3모드 탭
  - **색깔 읽기**: 의미 단위 4색(언제·어디서 `#4A90E2` · 누가 `#E87A3E` · 무엇을 `#38A169` · 어쨌다 `#8B5CF6`) 컬러 + 밑줄 + `/` 구분. 활성 덩어리는 노란 형광펜(`#FFF0B3`)으로 강조되고 하단에 `지금 읽는 중: [역할] — [텍스트]` 칩 표시. 덩어리를 탭하면 활성화 + TTS 낭독.
  - **직접 끊기**: 어절 사이 점선 슬롯을 눌러 `/`를 긋는 게임. 맞추면 초록 체크 + Web Audio "통통" 효과음, 틀리면 흔들림 + 힌트. 전부 맞추면 `끊어 읽기 성공!` 배지 + 컨페티.
  - **그냥 읽기**: 색·밑줄·슬래시 없는 원문 독서.
- 하단 컨트롤: `느리게`(`0.72x` ↔ `보통 0.95x`) | `▶ 듣기`(Web Speech API `ko-KR`, 덩어리 순서대로 하이라이트하며 낭독, 낭독 중 `정지`) | `다음 ›`(마지막 문장은 `확인 퀴즈 ›`)

### 확인 퀴즈 & 클리어
- 문제 1 (누가/왜 객관식) → 문제 2 (본문 근거 덩어리 터치)
- 정답 시 통통 효과음, 오답은 부드러운 흔들림 + 다시 시도
- 완료: 경량 캔버스 컨페티 + 스탬프(`localStorage: soksok.stamps.v1`) 저장 + `[처음으로] [다시 읽기] [다음 이야기]`

## 폴더 구조

```
soksok/
├─ public/images/            동화 삽화 (heungbu.png · sunmoon.png · turtle.png)
├─ src/
│  ├─ data/stories.ts        동화 데이터 + 스키마 (새 이야기 추가 지점)
│  ├─ lib/speech.ts          Web Speech API 낭독
│  ├─ lib/sound.ts           Web Audio 효과음
│  ├─ lib/storage.ts         완료 스탬프 localStorage
│  ├─ components/            HomeScreen · ReadingScreen · QuizScreen · DoneScreen · TopBar · Confetti · Icons
│  ├─ App.tsx                화면 전환(home → read → quiz → done)
│  └─ styles.css             시안 톤·레이아웃 스타일
└─ qa/                       Playwright QA 스크립트와 스크린샷(로컬 전용, git 제외)
```

## 새 이야기 추가하는 법 (`src/data/stories.ts`)

`STORIES` 배열에 `Story` 객체 하나만 더하면 홈 카드·읽기·퀴즈·스탬프가 자동으로 붙습니다.

```ts
{
  id: 'story-id',
  day: 4,
  category: '전래동화',
  title: '제목',
  subtitle: '짧은 한 줄',
  image: '/images/file.png',
  imageLabel: '삽화 라벨 칩',
  sentences: [
    { chunks: [ { text: '어느 봄날,', role: 'when' }, { text: '주인공이', role: 'who' }, { text: '무엇을', role: 'what' }, { text: '했어요.', role: 'act' } ] },
    // ... 6문장 내외
  ],
  quiz: {
    choice: { prompt: '질문', options: ['보기1', '보기2', '보기3'], answer: 1 },
    tap: { prompt: '질문', options: [ { text: '정답 덩어리', role: 'act' }, /* 3개 더 */ ], answer: 0 },
  },
}
```

- `role`: `when`(언제·어디서) · `who`(누가) · `what`(무엇을) · `act`(어쨌다)
- `chunks` 경계마다 `/`가 그어지고, 덩어리 안의 어절 사이는 끊지 않습니다(직접 끊기 게임의 정답이 됩니다).
- 넣은 뒤 `npm run build`로 타입 확인만 하면 됩니다.
