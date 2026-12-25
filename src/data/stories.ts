/**
 * 쏙쏙(Soksok) 동화 데이터 — 전래동화 10편 (DAY 1 ~ DAY 10)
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
 *
 * 장면 삽화(Scene)
 *  - 문장에 sceneImage / sceneLabel 이 붙어 있으면 그 문장부터 장면이 바뀝니다.
 *  - sceneImage 가 없는 문장은 앞 문장의 장면을 그대로 이어 받습니다(sceneAt 참고).
 *  - 기·승·전·결(또는 전반/후반) 전환 지점에만 장면을 붙입니다.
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
  /** 이 문장부터 보여 줄 장면 삽화 (public/ 기준 경로) */
  sceneImage?: string;
  /** 장면 라벨 칩 (없으면 story.imageLabel 사용) */
  sceneLabel?: string;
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
  /** 홈 카드 썸네일 겸 첫 장면 삽화 (public/ 기준 경로) */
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
/** 장면이 바뀌는 문장: sceneImage·sceneLabel + chunks */
const scene = (image: string, label: string, ...chunks: Chunk[]): Sentence => ({
  chunks,
  sceneImage: image,
  sceneLabel: label,
});

export const STORIES: Story[] = [
  // ─────────────────────────────────────────────────────────────
  // DAY 1 · 흥부와 놀부 (14문장 · 장면 3)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'heungbu-nolbu',
    day: 1,
    category: '전래동화',
    title: '흥부와 놀부',
    subtitle: '제비가 물어 온 박씨',
    image: '/images/heungbu.webp',
    imageLabel: '제비가 물어 온 박씨',
    sentences: [
      scene(
        '/images/heungbu.webp',
        '제비가 물어 온 박씨',
        c('옛날 옛적에,', 'when'),
        c('흥부와 놀부 형제가', 'who'),
        c('한 마을에', 'when'),
        c('살았어요.', 'act'),
      ),
      s(c('형 놀부는', 'who'), c('욕심이 많았고,', 'act'), c('동생 흥부는', 'who'), c('마음이 착했어요.', 'act')),
      s(
        c('어느 추운 겨울,', 'when'),
        c('흥부네 집에', 'when'),
        c('다친 제비 한 마리가', 'who'),
        c('날아왔어요.', 'act'),
      ),
      s(c('착한 흥부는', 'who'), c('제비의 다친 다리를', 'what'), c('정성껏', 'act'), c('감싸 주었어요.', 'act')),
      s(c('봄이 되자,', 'when'), c('제비는', 'who'), c('반짝이는 박씨를', 'what'), c('물고 왔어요.', 'act')),
      s(c('흥부는', 'who'), c('박씨를 마당에', 'what'), c('정성껏 심었어요.', 'act')),
      scene(
        '/images/heungbu-box.webp',
        '보물이 쏟아진 박',
        c('가을이 되자,', 'when'),
        c('흥부의 마당에는', 'when'),
        c('커다란 박들이', 'who'),
        c('주렁주렁 열렸어요.', 'act'),
      ),
      s(c('흥부는', 'who'), c('박을 톡톡 두드려', 'what'), c('활짝 쪼갰어요.', 'act')),
      s(
        c('박 속에서는', 'when'),
        c('반짝이는 보물과', 'who'),
        c('하얀 쌀가마니가', 'who'),
        c('쏟아져 나왔어요.', 'act'),
      ),
      scene(
        '/images/heungbu-goblin.webp',
        '놀부의 박에서 나온 도깨비',
        c('욕심 많은 놀부는', 'who'),
        c('흥부를 부러워하며', 'act'),
        c('제비를 일부러', 'what'),
        c('잡아 왔어요.', 'act'),
      ),
      s(c('이듬해 봄,', 'when'), c('놀부의 제비도', 'who'), c('박씨를', 'what'), c('물어 왔어요.', 'act')),
      s(c('놀부는', 'who'), c('박들을 모두 쪼개어', 'what'), c('큰 보물을', 'what'), c('가지려 했어요.', 'act')),
      s(
        c('하지만 박 속에서는', 'when'),
        c('무서운 도깨비가', 'who'),
        c('튀어나와', 'act'),
        c('놀부를 혼내 주었어요.', 'act'),
      ),
      s(c('착하게 살면', 'when'), c('복이 오고,', 'act'), c('욕심을 부리면', 'when'), c('탈이 나요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '놀부의 박에서 무서운 도깨비가 튀어나온 까닭은 무엇인가요?',
        options: ['박이 너무 작았기 때문이에요', '욕심을 부렸기 때문이에요', '착하게 살았기 때문이에요'],
        answer: 1,
      },
      tap: {
        prompt: '흥부가 박을 두드린 뒤에 일어난 일을 찾아 눌러 보세요.',
        options: [
          { text: '쏟아져 나왔어요.', role: 'act' },
          { text: '열렸어요.', role: 'act' },
          { text: '심었어요.', role: 'act' },
          { text: '물고 왔어요.', role: 'act' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 2 · 해와 달이 된 오누이 (14문장 · 장면 3)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'sun-and-moon',
    day: 2,
    category: '전래동화',
    title: '해와 달이 된 오누이',
    subtitle: '하늘로 오른 남매',
    image: '/images/sunmoon.webp',
    imageLabel: '하늘로 오른 남매',
    sentences: [
      scene(
        '/images/sunmoon-family.webp',
        '어머니와 남매',
        c('옛날 옛적에,', 'when'),
        c('착한 남매와 어머니가', 'who'),
        c('사이좋게', 'act'),
        c('살았어요.', 'act'),
      ),
      s(c('어느 날,', 'when'), c('어머니가', 'who'), c('맛있는 떡을 이고', 'what'), c('밭에 가셨어요.', 'act')),
      s(c('해가 질 무렵,', 'when'), c('남매는', 'who'), c('어머니를', 'what'), c('기다렸어요.', 'act')),
      scene(
        '/images/sunmoon-tiger.webp',
        '호랑이와 나무 위 남매',
        c('그날 밤,', 'when'),
        c('무서운 호랑이가', 'who'),
        c('집으로 찾아와', 'act'),
        c('문을 두드렸어요.', 'act'),
      ),
      s(c('남매는', 'who'), c('깜짝 놀라', 'act'), c('높은 나무 위로', 'when'), c('올라갔어요.', 'act')),
      s(c('호랑이는', 'who'), c('나무 아래에서', 'when'), c('입을 크게 벌리고', 'what'), c('기어올랐어요.', 'act')),
      s(c('남매는', 'who'), c('하늘을 향해', 'what'), c('간절히 빌었어요.', 'act')),
      s(c('그때,', 'when'), c('하늘에서', 'when'), c('튼튼한 밧줄이', 'who'), c('내려왔어요.', 'act')),
      scene(
        '/images/sunmoon.webp',
        '하늘로 오른 남매',
        c('남매는', 'who'),
        c('밧줄을 타고', 'what'),
        c('하늘로', 'when'),
        c('올라갔어요.', 'act'),
      ),
      s(c('호랑이도', 'who'), c('밧줄을 잡아', 'what'), c('따라 올라왔어요.', 'act')),
      s(c('하지만', 'when'), c('호랑이가 잡은 밧줄은', 'who'), c('썩어서', 'act'), c('끊어졌어요.', 'act')),
      s(c('호랑이는', 'who'), c('쿵 소리와 함께', 'when'), c('땅으로 떨어졌어요.', 'act')),
      s(c('하늘에 오른 남매는', 'who'), c('해와 달이 되어', 'act'), c('세상을', 'what'), c('환하게 비추었어요.', 'act')),
      s(c('어려움 속에서도', 'when'), c('하늘은', 'who'), c('착한 남매를', 'what'), c('도와주었어요.', 'act')),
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
          { text: '기어올랐어요.', role: 'act' },
        ],
        answer: 2,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 3 · 토끼와 거북이 (14문장 · 장면 3)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'hare-and-tortoise',
    day: 3,
    category: '이솝 우화',
    title: '토끼와 거북이',
    subtitle: '느림보 거북이의 경주',
    image: '/images/turtle.webp',
    imageLabel: '느림보 거북이의 경주',
    sentences: [
      scene(
        '/images/turtle-tease.webp',
        '거북이를 놀리는 토끼',
        c('어느 맑은 아침,', 'when'),
        c('자랑이 심한 토끼가', 'who'),
        c('거북이를', 'what'),
        c('놀렸어요.', 'act'),
      ),
      s(c('토끼는', 'who'), c('깡충깡충 뛰며', 'act'), c('자기가', 'who'), c('제일 빠르다고 했어요.', 'act')),
      s(c('화가 난 거북이는', 'who'), c('토끼에게', 'who'), c('달리기 시합을', 'what'), c('청했어요.', 'act')),
      s(c('두 친구는', 'who'), c('숲속 오솔길에서', 'when'), c('일, 이, 삼 하고', 'act'), c('달리기 시작했어요.', 'act')),
      scene(
        '/images/turtle-race.webp',
        '달리기 시합',
        c('출발 신호가 울리자,', 'when'),
        c('토끼는', 'who'),
        c('거북이를', 'what'),
        c('한참 앞질렀어요.', 'act'),
      ),
      s(c('토끼는', 'who'), c('뒤를 돌아보며', 'act'), c('거북이가', 'who'), c('우스워 보였어요.', 'act')),
      s(c('거북이는', 'who'), c('땀을 뻘뻘 흘리며', 'act'), c('한 걸음씩', 'what'), c('꾸준히 걸었어요.', 'act')),
      s(c('한참 앞서간 토끼는', 'who'), c('나무 그늘에서', 'when'), c('낮잠을', 'what'), c('잤어요.', 'act')),
      s(c('토끼는', 'who'), c('거북이가 아직 멀었다고', 'what'), c('생각하며', 'act'), c('눈을 감았어요.', 'act')),
      scene(
        '/images/turtle.webp',
        '느림보 거북이의 경주',
        c('그동안', 'when'),
        c('거북이는', 'who'),
        c('쉬지 않고', 'act'),
        c('결승선에 닿았어요.', 'act'),
      ),
      s(c('잠에서 깬 토끼는', 'who'), c('깜짝 놀라', 'act'), c('서둘러', 'act'), c('뛰어갔어요.', 'act')),
      s(c('하지만', 'when'), c('거북이는 이미', 'who'), c('결승 테이프를', 'what'), c('끊고 있었어요.', 'act')),
      s(c('토끼는', 'who'), c('얼굴이 빨개져', 'act'), c('거북이에게', 'who'), c('사과했어요.', 'act')),
      s(c('천천히 가도', 'when'), c('멈추지 않으면', 'when'), c('이길 수 있어요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '느림보 거북이가 토끼를 이긴 까닭은 무엇인가요?',
        options: ['쉬지 않고 끝까지 걸어서', '토끼보다 발이 빨라서', '나무 그늘에서 낮잠을 자서'],
        answer: 0,
      },
      tap: {
        prompt: '토끼가 낮잠을 잔 곳을 찾아 눌러 보세요.',
        options: [
          { text: '결승 테이프를', role: 'what' },
          { text: '나무 그늘에서', role: 'when' },
          { text: '출발 신호가 울리자,', role: 'when' },
          { text: '한 걸음씩', role: 'what' },
        ],
        answer: 1,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 4 · 선녀와 나무꾼 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'fairy-and-woodcutter',
    day: 4,
    category: '전래동화',
    title: '선녀와 나무꾼',
    subtitle: '하늘로 돌아간 선녀',
    image: '/images/fairy-bath.webp',
    imageLabel: '연못의 선녀와 나무꾼',
    sentences: [
      scene(
        '/images/fairy-bath.webp',
        '연못의 선녀와 나무꾼',
        c('옛날 옛적에,', 'when'),
        c('마음 착한 나무꾼이', 'who'),
        c('깊은 산속에서', 'when'),
        c('살았어요.', 'act'),
      ),
      s(
        c('어느 날,', 'when'),
        c('나무꾼은', 'who'),
        c('사슴의 안내를 받아', 'act'),
        c('숲속 연못에 갔어요.', 'act'),
      ),
      s(
        c('연못에는', 'when'),
        c('하늘에서 내려온', 'when'),
        c('예쁜 선녀들이', 'who'),
        c('목욕을 하고 있었어요.', 'act'),
      ),
      s(c('나무꾼은', 'who'), c('바위 뒤에 숨어', 'act'), c('선녀의 날개옷을', 'what'), c('슬쩍 가져갔어요.', 'act')),
      s(
        c('날개옷을 잃은 선녀는', 'who'),
        c('하늘로', 'when'),
        c('돌아가지 못하고', 'act'),
        c('나무꾼과 결혼했어요.', 'act'),
      ),
      s(c('두 사람 사이에는', 'when'), c('귀여운 아이', 'who'), c('남매가', 'who'), c('태어났어요.', 'act')),
      scene(
        '/images/fairy-sky.webp',
        '하늘에서 다시 만난 가족',
        c('어느 날,', 'when'),
        c('선녀는', 'who'),
        c('숨겨 둔 날개옷을', 'what'),
        c('찾아냈어요.', 'act'),
      ),
      s(c('선녀는', 'who'), c('두 아이를', 'what'), c('꼭 안아 주고', 'act'), c('하늘로 날아갔어요.', 'act')),
      s(
        c('나무꾼은', 'who'),
        c('돌아온 뒤', 'when'),
        c('선녀가 사라진 것을 알고', 'what'),
        c('크게 슬퍼했어요.', 'act'),
      ),
      s(
        c('까치와 까마귀가', 'who'),
        c('나무꾼을 도와', 'act'),
        c('하늘까지 오르는', 'what'),
        c('밧줄을 만들어 주었어요.', 'act'),
      ),
      s(c('나무꾼은', 'who'), c('밧줄을 타고', 'what'), c('하늘로', 'when'), c('올라갔어요.', 'act')),
      s(c('하늘에서', 'when'), c('나무꾼은', 'who'), c('선녀와 두 아이를', 'what'), c('다시 만났어요.', 'act')),
      s(
        c('옥황상제는', 'who'),
        c('나무꾼 가족에게', 'who'),
        c('일 년에 한 번', 'when'),
        c('만나도록 허락했어요.', 'act'),
      ),
      s(
        c('그래서 지금도', 'when'),
        c('칠월 칠석이 되면', 'when'),
        c('까치와 까마귀가', 'who'),
        c('다리를 놓는대요.', 'act'),
      ),
    ],
    quiz: {
      choice: {
        prompt: '선녀가 하늘로 다시 날아간 까닭은 무엇인가요?',
        options: [
          '날개옷을 찾았기 때문이에요',
          '나무꾼이 화를 냈기 때문이에요',
          '아이들이 장난을 많이 했기 때문이에요',
        ],
        answer: 0,
      },
      tap: {
        prompt: '선녀가 하늘로 돌아가는 데 쓰인 물건을 찾아 눌러 보세요.',
        options: [
          { text: '날개옷을', role: 'what' },
          { text: '밧줄을', role: 'what' },
          { text: '연못에는', role: 'when' },
          { text: '어느 날,', role: 'when' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 5 · 콩쥐팥쥐 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'kongjwi-patjwi',
    day: 5,
    category: '전래동화',
    title: '콩쥐팥쥐',
    subtitle: '꽃신 한 짝의 주인',
    image: '/images/kongjwi-jar.webp',
    imageLabel: '두꺼비와 참새의 도움',
    sentences: [
      scene(
        '/images/kongjwi-jar.webp',
        '두꺼비와 참새의 도움',
        c('옛날 옛적에,', 'when'),
        c('마음 착한 콩쥐가', 'who'),
        c('새어머니와 팥쥐와', 'who'),
        c('함께 살았어요.', 'act'),
      ),
      s(c('새어머니는', 'who'), c('콩쥐에게만', 'who'), c('힘든 일을', 'what'), c('시켰어요.', 'act')),
      s(c('어느 날,', 'when'), c('새어머니는', 'who'), c('깨진 항아리를', 'what'), c('채우라고 했어요.', 'act')),
      s(c('그때,', 'when'), c('착한 두꺼비가', 'who'), c('깨진 항아리를', 'what'), c('말끔히 고쳐 주었어요.', 'act')),
      s(
        c('콩쥐가', 'who'),
        c('바쁘게 일할 때마다', 'when'),
        c('참새 떼도', 'who'),
        c('날아와 도와주었어요.', 'act'),
      ),
      s(c('잔칫날이 되자,', 'when'), c('새어머니는', 'who'), c('팥쥐만 데리고', 'what'), c('잔치에 갔어요.', 'act')),
      s(c('콩쥐는', 'who'), c('슬퍼하며', 'act'), c('언덕에 앉아', 'when'), c('울고 있었어요.', 'act')),
      scene(
        '/images/kongjwi-prince.webp',
        '꽃신의 주인을 찾은 사또',
        c('그때,', 'when'),
        c('하늘에서 내려온 선녀가', 'who'),
        c('예쁜 꽃신과', 'what'),
        c('고운 옷을 주었어요.', 'act'),
      ),
      s(c('콩쥐는', 'who'), c('고운 옷을 입고', 'act'), c('잔치에', 'when'), c('갔어요.', 'act')),
      s(
        c('돌아가는 길에,', 'when'),
        c('콩쥐는', 'who'),
        c('작은 냇가에서', 'when'),
        c('꽃신 한 짝을 잃어버렸어요.', 'act'),
      ),
      s(c('그 꽃신을', 'what'), c('사또가 주워', 'act'), c('주인을', 'what'), c('찾기 시작했어요.', 'act')),
      s(c('팥쥐가', 'who'), c('먼저 꽃신을', 'what'), c('신어 봤지만', 'act'), c('발이 맞지 않았어요.', 'act')),
      s(
        c('마지막으로', 'when'),
        c('콩쥐가 꽃신을 신자', 'when'),
        c('꼭 맞아서', 'act'),
        c('모두가 깜짝 놀랐어요.', 'act'),
      ),
      s(c('착한 콩쥐는', 'who'), c('사또와', 'who'), c('행복하게', 'act'), c('살았어요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '콩쥐가 힘든 일을 할 때 도와준 친구는 누구인가요?',
        options: ['두꺼비와 참새', '호랑이와 여우', '도깨비와 산신령'],
        answer: 0,
      },
      tap: {
        prompt: '콩쥐가 잃어버린 물건을 찾아 눌러 보세요.',
        options: [
          { text: '꽃신 한 짝을', role: 'what' },
          { text: '고운 옷을 입고', role: 'act' },
          { text: '깨진 항아리를', role: 'what' },
          { text: '참새 떼도', role: 'who' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 6 · 혹부리 영감 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'lump-old-man',
    day: 6,
    category: '전래동화',
    title: '혹부리 영감',
    subtitle: '도깨비가 떼어 간 혹',
    image: '/images/lump-goblins.webp',
    imageLabel: '도깨비와 신난 노래',
    sentences: [
      scene(
        '/images/lump-goblins.webp',
        '도깨비와 신난 노래',
        c('옛날 옛적에,', 'when'),
        c('마음 착한 혹부리 영감이', 'who'),
        c('작은 마을에서', 'when'),
        c('살았어요.', 'act'),
      ),
      s(c('영감은', 'who'), c('볼에 큼직한 혹이', 'what'), c('있었지만', 'act'), c('늘 웃으며 살았어요.', 'act')),
      s(
        c('어느 날,', 'when'),
        c('영감은', 'who'),
        c('깊은 산에 들어갔다가', 'when'),
        c('날이 어두워졌어요.', 'act'),
      ),
      s(c('영감은', 'who'), c('커다란 나무 아래에서', 'when'), c('하룻밤을', 'what'), c('지내게 되었어요.', 'act')),
      s(c('한밤중에,', 'when'), c('도깨비들이', 'who'), c('불을 피우고', 'act'), c('나타났어요.', 'act')),
      s(c('도깨비들은', 'who'), c('신나게 노래하고', 'act'), c('춤을', 'what'), c('추었어요.', 'act')),
      s(
        c('영감은', 'who'),
        c('무섭지 않다며', 'act'),
        c('도깨비들과', 'who'),
        c('함께 어울려 노래했어요.', 'act'),
      ),
      scene(
        '/images/lump-two-men.webp',
        '혹이 두 개가 된 영감',
        c('왕도깨비는', 'who'),
        c('노래가 너무 좋다며', 'when'),
        c('영감의 혹을', 'what'),
        c('떼어 주었어요.', 'act'),
      ),
      s(
        c('영감은', 'who'),
        c('큰 보물을 받고', 'what'),
        c('혹도 없어지자', 'when'),
        c('기뻐하며 집으로 돌아갔어요.', 'act'),
      ),
      s(
        c('이 소문을 들은', 'when'),
        c('욕심 많은 영감도', 'who'),
        c('산속으로', 'when'),
        c('들어갔어요.', 'act'),
      ),
      s(
        c('그 영감은', 'who'),
        c('노래를', 'what'),
        c('엉망으로 불러', 'act'),
        c('도깨비들을 화나게 했어요.', 'act'),
      ),
      s(
        c('화가 난 도깨비들은', 'who'),
        c('영감의 혹 위에', 'when'),
        c('더 큰 혹을', 'what'),
        c('하나 더 붙였어요.', 'act'),
      ),
      s(c('욕심 많은 영감은', 'who'), c('혹이 두 개가 되어', 'act'), c('울며', 'act'), c('집으로 돌아왔어요.', 'act')),
      s(c('욕심을 부리면', 'when'), c('오히려', 'act'), c('손해를', 'what'), c('보게 된답니다.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '욕심 많은 영감에게 혹이 두 개가 된 까닭은 무엇인가요?',
        options: [
          '노래를 엉망으로 불러 도깨비들을 화나게 해서',
          '착하게 살아서',
          '보물을 많이 나누어 주어서',
        ],
        answer: 0,
      },
      tap: {
        prompt: '착한 혹부리 영감이 도깨비에게 받은 것을 찾아 눌러 보세요.',
        options: [
          { text: '큰 보물을 받고', role: 'what' },
          { text: '더 큰 혹을', role: 'what' },
          { text: '커다란 나무 아래에서', role: 'when' },
          { text: '작은 마을에서', role: 'when' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 7 · 금도끼 은도끼 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'gold-axe',
    day: 7,
    category: '전래동화',
    title: '금도끼 은도끼',
    subtitle: '정직한 나무꾼과 금도끼',
    image: '/images/gold-axe-pond.webp',
    imageLabel: '연못에서 나온 산신령',
    sentences: [
      scene(
        '/images/gold-axe-pond.webp',
        '연못에서 나온 산신령',
        c('옛날 옛적에,', 'when'),
        c('정직한 나무꾼이', 'who'),
        c('작은 마을에서', 'when'),
        c('살았어요.', 'act'),
      ),
      s(
        c('어느 날,', 'when'),
        c('나무꾼은', 'who'),
        c('깊은 산속 연못가에서', 'when'),
        c('나무를 베고 있었어요.', 'act'),
      ),
      s(c('그런데', 'when'), c('손이 미끄러져', 'act'), c('소중한 쇠도끼가', 'who'), c('연못에 빠졌어요.', 'act')),
      s(c('그때,', 'when'), c('연못에서', 'when'), c('하얀 수염의 산신령이', 'who'), c('나타났어요.', 'act')),
      s(c('산신령은', 'who'), c('반짝이는 금도끼를', 'what'), c('꺼내', 'act'), c('네 도끼냐고 물었어요.', 'act')),
      s(c('정직한 나무꾼은', 'who'), c('내 것이 아니라고', 'what'), c('솔직하게', 'act'), c('대답했어요.', 'act')),
      s(c('이번에는', 'when'), c('산신령이', 'who'), c('은도끼를 꺼내', 'act'), c('다시 물었어요.', 'act')),
      s(c('나무꾼은', 'who'), c('또 내 것이 아니라고', 'what'), c('대답했어요.', 'act')),
      s(
        c('마지막으로', 'when'),
        c('낡은 쇠도끼를 꺼내자', 'when'),
        c('나무꾼은', 'who'),
        c('기뻐하며 맞다고 했어요.', 'act'),
      ),
      s(
        c('산신령은', 'who'),
        c('정직한 마음이 기뻐서', 'when'),
        c('금도끼와 은도끼를', 'what'),
        c('선물로 주었어요.', 'act'),
      ),
      scene(
        '/images/gold-axe-greedy.webp',
        '빈손이 된 욕심쟁이',
        c('이 소문을 들은', 'when'),
        c('욕심 많은 나무꾼은', 'who'),
        c('연못에 일부러', 'when'),
        c('쇠도끼를 빠뜨렸어요.', 'act'),
      ),
      s(c('산신령이', 'who'), c('금도끼를 꺼내자', 'when'), c('욕심쟁이는', 'who'), c('제 것이라고 속였어요.', 'act')),
      s(
        c('화가 난 산신령은', 'who'),
        c('도끼를 모두 들고', 'act'),
        c('사라졌고,', 'act'),
        c('욕심쟁이는 빈손이 되었어요.', 'act'),
      ),
      s(c('정직한 마음은', 'who'), c('어떤 보물보다', 'what'), c('소중하답니다.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '산신령이 정직한 나무꾼에게 금도끼와 은도끼를 준 까닭은 무엇인가요?',
        options: ['정직하게 대답해서', '도끼를 많이 가지고 있어서', '노래를 잘 불러서'],
        answer: 0,
      },
      tap: {
        prompt: '욕심 많은 나무꾼이 산신령에게 거짓말한 내용을 찾아 눌러 보세요.',
        options: [
          { text: '쇠도끼를 빠뜨렸어요.', role: 'act' },
          { text: '솔직하게', role: 'act' },
          { text: '선물로 주었어요.', role: 'act' },
          { text: '제 것이라고 속였어요.', role: 'act' },
        ],
        answer: 3,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 8 · 의좋은 형제 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'kind-brothers',
    day: 8,
    category: '전래동화',
    title: '의좋은 형제',
    subtitle: '밤마다 볏단을 옮긴 형제',
    image: '/images/brothers-farm.webp',
    imageLabel: '함께 벼를 거둔 형제',
    sentences: [
      scene(
        '/images/brothers-farm.webp',
        '함께 벼를 거둔 형제',
        c('옛날 옛적에,', 'when'),
        c('사이좋은 두 형제가', 'who'),
        c('이웃해서', 'when'),
        c('살았어요.', 'act'),
      ),
      s(c('형은', 'who'), c('마음이 넓었고,', 'act'), c('동생은', 'who'), c('늘 형을 생각했어요.', 'act')),
      s(c('가을이 되자,', 'when'), c('두 사람의 논에는', 'when'), c('황금빛 벼가', 'who'), c('가득 익었어요.', 'act')),
      s(c('형제는', 'who'), c('함께', 'act'), c('벼를 베고', 'what'), c('탈곡을 했어요.', 'act')),
      s(c('벼는', 'who'), c('똑같이 나누어', 'act'), c('두 집 창고에', 'when'), c('차곡차곡 쌓였어요.', 'act')),
      s(c('그런데', 'when'), c('형은', 'who'), c('동생 집 식구가 많아서', 'when'), c('마음이 쓰였어요.', 'act')),
      s(c('동생도', 'who'), c('형네 집이', 'what'), c('걱정되어', 'act'), c('잠이 오지 않았어요.', 'act')),
      scene(
        '/images/brothers-night.webp',
        '밤길에서 만난 형제',
        c('어느 깊은 밤,', 'when'),
        c('형은', 'who'),
        c('몰래 볏단을 지고', 'act'),
        c('동생 집으로 갔어요.', 'act'),
      ),
      s(c('바로 그때,', 'when'), c('동생도', 'who'), c('볏단을 지고', 'act'), c('형 집으로 오고 있었어요.', 'act')),
      s(c('두 형제는', 'who'), c('길 한가운데서', 'when'), c('마주 보고', 'act'), c('깜짝 놀랐어요.', 'act')),
      s(c('서로를 생각하는 마음이', 'who'), c('똑같았어요.', 'act')),
      s(c('두 형제는', 'who'), c('볏단을 내려놓고', 'what'), c('서로 꼭', 'act'), c('안아 주었어요.', 'act')),
      s(c('이튿날 아침,', 'when'), c('두 집 창고에는', 'when'), c('볏단이', 'who'), c('그대로 가득했어요.', 'act')),
      s(c('서로 아끼는 마음은', 'who'), c('어떤 선물보다', 'what'), c('값진 것이었어요.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '형과 동생이 밤마다 몰래 한 일은 무엇인가요?',
        options: ['서로의 집에 볏단을 져다 주었어요', '논에 물을 대 주었어요', '맛있는 음식을 만들어 주었어요'],
        answer: 0,
      },
      tap: {
        prompt: '형이 밤에 몰래 한 일을 찾아 눌러 보세요.',
        options: [
          { text: '몰래 볏단을 지고', role: 'act' },
          { text: '잠이 오지 않았어요.', role: 'act' },
          { text: '황금빛 벼가', role: 'who' },
          { text: '마음이 넓었고,', role: 'act' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 9 · 심청전 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'shim-cheong',
    day: 9,
    category: '전래동화',
    title: '심청전',
    subtitle: '아버지를 위한 효녀',
    image: '/images/shimcheong-sea.webp',
    imageLabel: '인당수의 연꽃',
    sentences: [
      scene(
        '/images/shimcheong-sea.webp',
        '인당수의 연꽃',
        c('옛날 옛적에,', 'when'),
        c('효녀 심청이', 'who'),
        c('가난한 아버지와', 'who'),
        c('단둘이 살았어요.', 'act'),
      ),
      s(
        c('아버지 심봉사는', 'who'),
        c('앞을 보지 못했지만', 'act'),
        c('심청은', 'who'),
        c('아버지를 정성껏 모셨어요.', 'act'),
      ),
      s(c('어느 날,', 'when'), c('심청은', 'who'), c('아버지가 길에서', 'when'), c('넘어지는 것을 보았어요.', 'act')),
      s(
        c('스님은', 'who'),
        c('공양미 삼백 석을 바치면', 'when'),
        c('아버지의 눈이', 'who'),
        c('뜰 거라고 했어요.', 'act'),
      ),
      s(
        c('어느 날,', 'when'),
        c('뱃사람들이', 'who'),
        c('공양미 삼백 석을 주겠다고', 'what'),
        c('찾아왔어요.', 'act'),
      ),
      s(c('인당수 제물이 되어 달라는 말에', 'when'), c('심청은', 'who'), c('기꺼이', 'act'), c('나섰어요.', 'act')),
      s(
        c('배가 인당수에 이르자,', 'when'),
        c('심청은', 'who'),
        c('하늘에 기도하고', 'act'),
        c('푸른 바다로 뛰어들었어요.', 'act'),
      ),
      scene(
        '/images/shimcheong-reunion.webp',
        '아버지와 다시 만난 심청',
        c('그때,', 'when'),
        c('바닷속에서', 'when'),
        c('연꽃이 피어올라', 'who'),
        c('심청을 감싸 안았어요.', 'act'),
      ),
      s(c('심청은', 'who'), c('하늘의 도움으로', 'when'), c('용궁에서', 'when'), c('살아나게 되었어요.', 'act')),
      s(c('한편,', 'when'), c('인당수의 뱃사람들은', 'who'), c('커다란 연꽃을', 'what'), c('건져 올렸어요.', 'act')),
      s(c('연꽃 속에서', 'when'), c('심청이 나오자,', 'when'), c('사람들은', 'who'), c('깜짝 놀랐어요.', 'act')),
      s(c('심청은', 'who'), c('아버지를 찾아가', 'act'), c('환하게 웃으며', 'act'), c('꼭 안았어요.', 'act')),
      s(
        c('효녀 심청의 정성이', 'who'),
        c('하늘을 감동시켜', 'act'),
        c('아버지의 눈이', 'who'),
        c('환하게 떴어요.', 'act'),
      ),
      s(c('부모님을 아끼는 마음은', 'who'), c('세상을', 'what'), c('환하게', 'act'), c('밝혀 준답니다.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '심청이 인당수에 몸을 던진 까닭은 무엇인가요?',
        options: ['아버지의 눈을 뜨게 하려고', '바다 구경이 하고 싶어서', '뱃사람이 되고 싶어서'],
        answer: 0,
      },
      tap: {
        prompt: '심청이 바다에 뛰어든 뒤, 심청을 감싸 안은 것을 찾아 눌러 보세요.',
        options: [
          { text: '연꽃이 피어올라', role: 'who' },
          { text: '커다란 연꽃을', role: 'what' },
          { text: '공양미 삼백 석을 주겠다고', role: 'what' },
          { text: '아버지를 정성껏 모셨어요.', role: 'act' },
        ],
        answer: 0,
      },
    },
  },

  // ─────────────────────────────────────────────────────────────
  // DAY 10 · 별주부전 (14문장 · 장면 2)
  // ─────────────────────────────────────────────────────────────
  {
    id: 'rabbit-and-dragon',
    day: 10,
    category: '전래동화',
    title: '별주부전',
    subtitle: '간을 두고 왔다고 한 꾀',
    image: '/images/rabbit-dragon-palace.webp',
    imageLabel: '용궁에 간 토끼',
    sentences: [
      scene(
        '/images/rabbit-dragon-palace.webp',
        '용궁에 간 토끼',
        c('옛날 옛적에,', 'when'),
        c('바닷속 용궁에는', 'when'),
        c('용왕님이', 'who'),
        c('살았어요.', 'act'),
      ),
      s(c('어느 날,', 'when'), c('용왕님이', 'who'), c('크게 병이 나서', 'act'), c('자리에 누웠어요.', 'act')),
      s(c('의원은', 'who'), c('토끼의 간을 먹으면', 'when'), c('병이 나을 거라고', 'what'), c('말했어요.', 'act')),
      s(
        c('용왕은', 'who'),
        c('별주부 거북이에게', 'who'),
        c('토끼를 데려오라고', 'what'),
        c('명령했어요.', 'act'),
      ),
      s(c('별주부는', 'who'), c('육지로 올라가', 'act'), c('산속에서', 'when'), c('토끼를 찾았어요.', 'act')),
      s(c('별주부는', 'who'), c('토끼에게', 'who'), c('용궁으로 가자고', 'what'), c('달콤하게 꼬셨지요.', 'act')),
      s(c('토끼는', 'who'), c('신이 나서', 'act'), c('별주부의 등에', 'when'), c('올라탔어요.', 'act')),
      scene(
        '/images/rabbit-moon-cliff.webp',
        '바위 위의 꾀 많은 토끼',
        c('하지만', 'when'),
        c('용궁에 도착하자,', 'when'),
        c('용왕이 토끼의 간을', 'what'),
        c('달라고 했어요.', 'act'),
      ),
      s(c('토끼는', 'who'), c('깜짝 놀랐지만', 'act'), c('재빨리', 'act'), c('꾀를 냈어요.', 'act')),
      s(c('토끼는', 'who'), c('간을 씻으려고', 'act'), c('바위에 두고 왔다고', 'what'), c('말했어요.', 'act')),
      s(c('용왕은', 'who'), c('토끼의 말을 믿고', 'what'), c('다시 육지로', 'when'), c('보내 주었어요.', 'act')),
      s(
        c('육지로 돌아온 토끼는', 'who'),
        c('바위 위에 올라가', 'when'),
        c('별주부에게', 'who'),
        c('손을 흔들었어요.', 'act'),
      ),
      s(c('토끼는', 'who'), c('웃으며', 'act'), c('다시는 속지 않겠다고', 'what'), c('외쳤어요.', 'act')),
      s(c('어려울 때일수록', 'when'), c('침착하게 꾀를 내는', 'act'), c('지혜가', 'who'), c('필요하답니다.', 'act')),
    ],
    quiz: {
      choice: {
        prompt: '토끼가 용궁에서 살아서 돌아올 수 있었던 까닭은 무엇인가요?',
        options: [
          '재빨리 꾀를 내어 간을 두고 왔다고 말해서',
          '용왕과 싸워서 이겨서',
          '거북이의 등에 타고 도망쳐서',
        ],
        answer: 0,
      },
      tap: {
        prompt: '토끼가 간을 어디에 두고 왔다고 했는지 찾아 눌러 보세요.',
        options: [
          { text: '바위에 두고 왔다고', role: 'what' },
          { text: '용궁으로 가자고', role: 'what' },
          { text: '산속에서', role: 'when' },
          { text: '육지로 올라가', role: 'act' },
        ],
        answer: 0,
      },
    },
  },
];

/** 이 문장 이후에 장면이 바뀌는지 (문장 idx에서 새 장면이 시작되는지) */
export function isSceneStart(story: Story, idx: number): boolean {
  return Boolean(story.sentences[idx]?.sceneImage);
}

/** idx번째 문장에서 보여 줄 장면 삽화·라벨 (가장 가까운 앞 장면을 이어 받는다) */
export function sceneAt(story: Story, idx: number): { image: string; label: string } {
  const last = Math.min(Math.max(0, idx), story.sentences.length - 1);
  for (let i = last; i >= 0; i--) {
    const snt = story.sentences[i];
    if (snt.sceneImage) {
      return { image: snt.sceneImage, label: snt.sceneLabel ?? story.imageLabel };
    }
  }
  return { image: story.image, label: story.imageLabel };
}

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
