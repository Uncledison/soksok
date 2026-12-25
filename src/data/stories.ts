/**
 * 쏙쏙(Soksok) 동화 데이터
 * ------------------------------------------------------------------
 * 새 이야기를 추가하려면 `Story` 객체 하나를 STORIES 배열에 더하면 됩니다.
 * 화면(홈 카드·읽기·퀴즈)은 모두 이 스키마만 보고 그려지므로
 * 추후 AI 자동 변환기(동화 원문 → Story JSON)를 붙이기도 쉽습니다.
 *
 * 역할(Role) 4색
 *  - when : 언제·어디서 (파랑)
 *  - who  : 누가          (주황)
 *  - what : 무엇을        (초록)
 *  - act  : 어쨌다        (보라)
 *
 * 문장(Sentence)은 "한 번에 끊어 읽는 호흡" 단위이고,
 * 그 안의 chunks 배열이 의미 단위(끊어 읽기 덩어리)입니다.
 * chunks 경계마다 화면에 `/`가 그어지며, '직접 끊기' 게임의 정답이 됩니다.
 * 덩어리 안의 어절 사이는 끊지 않습니다.
 */

export type Role = 'when' | 'who' | 'what' | 'act';

export interface Chunk {
  /** 화면에 보이는 덩어리 글자 (쉼표·마침표 포함) */
  text: string;
  /** 의미 역할 */
  role: Role;
}

export interface Sentence {
  chunks: Chunk[];
}

export interface ChoiceQuestion {
  prompt: string;
  /** 객관식 보기 (3개) */
  options: string[];
  /** 정답 보기의 인덱스 */
  answer: number;
}

export interface TapQuestionOption {
  text: string;
  role: Role;
}

export interface TapQuestion {
  prompt: string;
  /** 본문 덩어리 중에서 고르는 4개 보기 */
  options: TapQuestionOption[];
  /** 정답 보기의 인덱스 */
  answer: number;
}

export interface Story {
  id: string;
  /** DAY 번호 (1부터) */
  day: number;
  /** 배지에 들어가는 갈래 */
  category: string;
  title: string;
  /** 홈 카드·삽화 라벨에 쓰는 짧은 한 줄 */
  subtitle: string;
  /** public/ 기준 삽화 경로 */
  image: string;
  /** 삽화 좌하단 라벨 칩 */
  imageLabel: string;
  sentences: Sentence[];
  quiz: {
    choice: ChoiceQuestion;
    tap: TapQuestion;
  };
}

export interface RoleMeta {
  label: string;
  /** 범례 도트 색 */
  dot: string;
  /** 본문 글자색 */
  text: string;
  /** 밑줄·강조 색 */
  line: string;
}

export const ROLE_META: Record<Role, RoleMeta> = {
  when: { label: '언제·어디서', dot: '#4A90E2', text: '#2E6FD6', line: '#4A90E2' },
  who: { label: '누가', dot: '#E87A3E', text: '#DB6A28', line: '#E87A3E' },
  what: { label: '무엇을', dot: '#38A169', text: '#2C8A55', line: '#38A169' },
  act: { label: '어쨌다', dot: '#8B5CF6', text: '#7A4DDD', line: '#8B5CF6' },
};

export const ROLE_ORDER: Role[] = ['when', 'who', 'what', 'act'];

const c = (text: string, role: Role): Chunk => ({ text, role });
const s = (...chunks: Chunk[]): Sentence => ({ chunks });

export const STORIES: Story[] = [
  {
    id: 'heungbu-nolbu',
    day: 1,
    category: '전래동화',
    title: '흥부와 놀부',
    subtitle: '제비가 물어 온 박씨',
    image: '/images/heungbu.png',
    imageLabel: '제비가 물어 온 박씨',
    sentences: [
      s(
        c('어느 따뜻한 봄날,', 'when'),
        c('착한 제비가', 'who'),
        c('반짝이는 박씨를', 'what'),
        c('물고 왔어요.', 'act'),
      ),
      s(c('흥부는', 'who'), c('박씨를 마당에', 'what'), c('정성껏 심었어요.', 'act')),
      s(c('가을이 되자,', 'when'), c('커다란 박이', 'who'), c('주렁주렁 열렸어요.', 'act')),
      s(c('박을 톡톡 두드리자,', 'when'), c('귀한 보물이', 'who'), c('쏟아졌어요.', 'act')),
      s(
        c('욕심 많은 놀부도', 'who'),
        c('박을 쪼개자,', 'when'),
        c('무서운 도깨비가', 'who'),
        c('튀어나왔어요.', 'act'),
      ),
      s(c('착하게 살면', 'when'), c('복이 오고,', 'act'), c('욕심을 부리면', 'when'), c('탈이 나요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '놀부의 박에서 무서운 도깨비가 튀어나온 까닭은 무엇인가요?',
        options: [
          '박이 너무 작았기 때문이에요',
          '욕심을 부렸기 때문이에요',
          '착하게 살았기 때문이에요',
        ],
        answer: 1,
      },
      tap: {
        prompt: '흥부가 박을 두드린 뒤에 일어난 일을 찾아 눌러 보세요.',
        options: [
          { text: '쏟아졌어요.', role: 'act' },
          { text: '열렸어요.', role: 'act' },
          { text: '튀어나왔어요.', role: 'act' },
          { text: '심었어요.', role: 'act' },
        ],
        answer: 0,
      },
    },
  },
  {
    id: 'sun-and-moon',
    day: 2,
    category: '전래동화',
    title: '해와 달이 된 오누이',
    subtitle: '하늘로 오른 남매',
    image: '/images/sunmoon.png',
    imageLabel: '하늘로 오른 남매',
    sentences: [
      s(c('옛날 옛적에,', 'when'), c('착한 남매와 어머니가', 'who'), c('사이좋게 살았어요.', 'act')),
      s(c('어느 날,', 'when'), c('어머니가', 'who'), c('떡을 들고', 'what'), c('밭에 가셨어요.', 'act')),
      s(
        c('그날 밤,', 'when'),
        c('무서운 호랑이가', 'who'),
        c('집으로 찾아와', 'act'),
        c('문을 두드렸어요.', 'act'),
      ),
      s(c('남매는', 'who'), c('깜짝 놀라', 'act'), c('높은 나무 위에', 'when'), c('올라갔어요.', 'act')),
      s(c('그때,', 'when'), c('하늘에서', 'when'), c('튼튼한 밧줄이', 'who'), c('내려왔어요.', 'act')),
      s(
        c('남매는', 'who'),
        c('밧줄을 타고 하늘로 올라가', 'act'),
        c('해와 달이 되었어요.', 'act'),
      ),
    ],
    quiz: {
      choice: {
        prompt: '남매가 밧줄을 타고 하늘로 올라간 까닭은 무엇인가요?',
        options: ['하늘에 있는 별을 세려고', '떡을 더 먹으려고', '무서운 호랑이를 피하려고'],
        answer: 2,
      },
      tap: {
        prompt: '하늘에서 남매에게 밧줄이 내려온 장면을 찾아 눌러 보세요.',
        options: [
          { text: '올라갔어요.', role: 'act' },
          { text: '문을 두드렸어요.', role: 'act' },
          { text: '내려왔어요.', role: 'act' },
          { text: '밭에 가셨어요.', role: 'act' },
        ],
        answer: 2,
      },
    },
  },
  {
    id: 'hare-and-tortoise',
    day: 3,
    category: '이솝 우화',
    title: '토끼와 거북이',
    subtitle: '느림보 거북이의 경주',
    image: '/images/turtle.png',
    imageLabel: '느림보 거북이의 경주',
    sentences: [
      s(c('어느 맑은 아침,', 'when'), c('자랑이 심한 토끼가', 'who'), c('거북이를', 'what'), c('놀렸어요.', 'act')),
      s(
        c('화가 난 거북이는', 'who'),
        c('토끼에게 달리기 시합을', 'what'),
        c('청했어요.', 'act'),
      ),
      s(
        c('출발 신호가 울리자,', 'when'),
        c('토끼는', 'who'),
        c('거북이를', 'what'),
        c('한참 앞질렀어요.', 'act'),
      ),
      s(
        c('한참 앞서간 토끼는', 'who'),
        c('나무 그늘에서', 'when'),
        c('낮잠을', 'what'),
        c('잤어요.', 'act'),
      ),
      s(
        c('그동안', 'when'),
        c('거북이는', 'who'),
        c('쉬지 않고', 'act'),
        c('결승선을', 'what'),
        c('통과했어요.', 'act'),
      ),
      s(c('천천히 가도', 'when'), c('멈추지 않으면', 'when'), c('이길 수 있어요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '느림보 거북이가 토끼를 이긴 까닭은 무엇인가요?',
        options: [
          '쉬지 않고 끝까지 걸어서',
          '토끼보다 발이 빨라서',
          '나무 그늘에서 낮잠을 자서',
        ],
        answer: 0,
      },
      tap: {
        prompt: '토끼가 낮잠을 잔 곳을 찾아 눌러 보세요.',
        options: [
          { text: '결승선을', role: 'what' },
          { text: '나무 그늘에서', role: 'when' },
          { text: '출발 신호가 울리자,', role: 'when' },
          { text: '거북이를', role: 'what' },
        ],
        answer: 1,
      },
    },
  },
];

/** 문장의 덩어리 글자만 순서대로 */
export const chunkTexts = (sentence: Sentence): string[] => sentence.chunks.map((ch) => ch.text);

/** 문장 전체를 공백으로 이은 원문 */
export const sentenceText = (sentence: Sentence): string => chunkTexts(sentence).join(' ');

export interface CutToken {
  word: string;
  /** 이 어절이 속한 덩어리 인덱스 */
  chunk: number;
}

/**
 * '직접 끊기' 게임용: 문장을 어절 토큰으로 쪼개고
 * 덩어리 경계 여부를 계산한다.
 */
export function tokenizeForCut(sentence: Sentence): {
  tokens: CutToken[];
  /** tokens[i]와 tokens[i+1] 사이가 진짜 끊을 곳인지 (길이 = tokens.length - 1) */
  boundaries: boolean[];
  /** 찾아야 할 끊을 곳 총 개수 */
  total: number;
} {
  const tokens: CutToken[] = [];
  sentence.chunks.forEach((chunk, ci) => {
    chunk.text
      .trim()
      .split(/\s+/)
      .forEach((word) => tokens.push({ word, chunk: ci }));
  });
  const boundaries: boolean[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    boundaries.push(tokens[i].chunk !== tokens[i + 1].chunk);
  }
  return { tokens, boundaries, total: boundaries.filter(Boolean).length };
}
