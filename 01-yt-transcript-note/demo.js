/**
 * YT Note — demo data for `popup.html?demo=1` (store screenshots & offline preview).
 * Fictional sample video; no network or chrome APIs are used in demo mode.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YTNOTE_DEMO = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TRACKS = [
    { languageCode: 'ko', kind: '', label: '한국어', isAuto: false, baseUrl: '' },
    { languageCode: 'en', kind: '', label: 'English', isAuto: false, baseUrl: '' }
  ];

  var KO_CUES = [
    { t: 0, text: '안녕하세요, 테크 인사이트입니다. 오늘은 2027년 AI 업계를 관통할 세 가지 큰 흐름을 정리해 보겠습니다.' },
    { t: 12, text: '첫 번째 키워드는 바로 AI 에이전트입니다. 챗봇이 질문에 답하는 수준을 넘어서, 스스로 계획을 세우고 도구를 써서 일을 끝내는 단계로 넘어가고 있죠.' },
    { t: 27, text: '이미 코딩 에이전트는 이슈를 읽고, 코드를 고치고, 테스트까지 돌려서 풀 리퀘스트를 올립니다. 사람은 방향만 잡아 주는 역할로 바뀌고 있습니다.' },
    { t: 41, text: '두 번째는 온디바이스 AI입니다. 스마트폰과 노트북 안에서 직접 돌아가는 소형 모델이 빠르게 좋아지고 있어요.' },
    { t: 56, text: '클라우드로 보내지 않아도 번역, 요약, 음성 인식이 가능해지면서 개인정보 보호와 비용 절감, 두 가지를 동시에 잡을 수 있게 됩니다.' },
    { t: 70, text: '세 번째는 일의 재편입니다. 보고서 작성, 데이터 정리, 고객 응대 같은 반복 업무가 가장 먼저 자동화됩니다.' },
    { t: 86, text: '중요한 건 AI를 잘 쓰는 사람과 그렇지 않은 사람의 격차가 아니라, AI에게 일을 맡기는 방법을 아는 사람과 모르는 사람의 격차가 벌어진다는 점입니다.' },
    { t: 101, text: '그렇다면 우리는 무엇을 준비해야 할까요? 첫째, 내 업무를 작은 단위로 쪼개서 어디까지 맡길 수 있는지 적어 보는 것이 좋습니다.' },
    { t: 115, text: '둘째, 결과를 검증하는 기준을 만드세요. 에이전트가 만든 결과물은 반드시 사람이 확인하는 체크포인트가 필요합니다.' },
    { t: 130, text: '셋째, 프롬프트를 자산으로 관리하세요. 잘 통하는 지시문을 문서로 남기면 팀 전체의 생산성이 올라갑니다.' },
    { t: 145, text: '실제 한 스타트업 사례를 보면, 고객 지원팀이 AI 에이전트를 도입한 뒤 1차 응대 시간이 62% 줄었습니다. 상담사는 복잡한 문의에 집중하게 됐고요.' },
    { t: 160, text: '반대로 실패한 사례도 있습니다. 도구만 도입하고 업무 프로세스를 바꾸지 않으면, 오히려 확인할 일만 늘어나는 경우가 많았습니다.' },
    { t: 176, text: 'AI 도입의 핵심은 기술이 아니라 프로세스 설계라는 말, 꼭 기억하셨으면 합니다.' },
    { t: 190, text: '이제 2027년 전망을 정리해 보겠습니다. 첫째, 범용 에이전트 플랫폼 경쟁이 본격화됩니다.' },
    { t: 206, text: '둘째, 7B 이하의 소형 언어 모델이 스마트폰에 기본 탑재되는 흐름이 가속화됩니다.' },
    { t: 221, text: '셋째, AI가 만든 콘텐츠의 출처를 표시하는 규제와 표준이 자리를 잡습니다.' },
    { t: 235, text: '넷째, AI 평가와 안전을 전담하는 직무가 새로 생겨납니다.' },
    { t: 250, text: '개인에게는 어떤 기회가 있을까요? 가장 현실적인 건 기존 업무에 AI를 접목해서 생산성을 높인 사례를 만드는 것입니다.' },
    { t: 266, text: '예를 들어 주간 보고서를 자동 초안으로 만들고, 회의록에서 할 일을 자동으로 뽑아 주는 워크플로우는 주말 한나절이면 만들 수 있습니다.' },
    { t: 281, text: '이런 작은 자동화가 쌓이면, 회사 안에서 AI를 가장 잘 쓰는 사람이 됩니다.' },
    { t: 297, text: '도구는 넘쳐납니다. 문제는 도구가 아니라, 어떤 일을 맡기고 어떻게 검증할지에 대한 감각입니다.' },
    { t: 312, text: '오늘은 에이전트, 온디바이스 AI, 그리고 일의 변화라는 세 가지 흐름을 살펴봤습니다.' },
    { t: 328, text: '요약하면 이렇습니다. 에이전트에게 일을 맡기고, 검증 기준을 세우고, 프롬프트를 자산으로 남기세요.' },
    { t: 342, text: '다음 영상에서는 실제로 노션과 메일을 자동화하는 워크플로우를 단계별로 보여 드리겠습니다.' },
    { t: 357, text: '구독과 좋아요, 알림 설정은 더 나은 콘텐츠 제작에 큰 힘이 됩니다. 오늘도 시청해 주셔서 감사합니다.' }
  ];

  var EN_CUES = [
    { t: 0, text: 'Hi everyone, welcome back to Tech Insight. Today we are breaking down the three AI shifts that will define 2027.' },
    { t: 12, text: 'The first keyword is AI agents. Chatbots that answer questions are giving way to systems that plan, use tools and finish tasks on their own.' },
    { t: 27, text: 'Coding agents already read issues, patch code, run tests and open pull requests. The human role is shifting toward setting direction.' },
    { t: 41, text: 'The second shift is on-device AI. Small language models that run directly on phones and laptops are getting remarkably good.' },
    { t: 56, text: 'When translation, summarization and speech recognition work without the cloud, you get privacy and cost savings at the same time.' },
    { t: 70, text: 'The third shift is the redesign of work itself. Reports, data cleanup and first-line support are being automated first.' },
    { t: 86, text: 'The real gap is not between people who use AI and people who do not. It is between people who know how to delegate work to AI and those who do not.' },
    { t: 101, text: 'So what should we prepare? First, break your job into small tasks and list which ones can be handed off.' },
    { t: 115, text: 'Second, define verification checkpoints. Anything an agent produces should pass a human review step.' },
    { t: 130, text: 'Third, treat prompts as assets. Writing down what works raises the productivity of the whole team.' },
    { t: 145, text: 'One startup saw first-response time drop by 62% after deploying support agents. Human agents focused on complex cases.' },
    { t: 160, text: 'On the flip side, some teams failed. They bought tools without changing their processes and ended up reviewing more work than before.' },
    { t: 176, text: 'The takeaway: AI adoption is about process design, not technology.' },
    { t: 190, text: 'Now the 2027 outlook. One, general-purpose agent platforms will compete hard for developers.' },
    { t: 206, text: 'Two, small models under 7B parameters will ship natively on flagship phones.' },
    { t: 221, text: 'Three, content provenance rules and standards for AI-generated media will settle in.' },
    { t: 235, text: 'Four, AI evaluation and safety roles will become a standard job family.' },
    { t: 250, text: 'For individuals, the most practical opportunity is building a visible case of AI applied to your existing work.' },
    { t: 266, text: 'For example, a workflow that drafts your weekly report and extracts action items from meeting notes takes a weekend to build.' },
    { t: 281, text: 'Small automations like these compound, and soon you are the person everyone asks about AI.' },
    { t: 297, text: 'Tools are everywhere. The real skill is deciding what to delegate and how to verify it.' },
    { t: 312, text: 'Today we covered agents, on-device AI and the future of work.' },
    { t: 328, text: 'To recap: delegate to agents, set verification criteria, and save your prompts as assets.' },
    { t: 342, text: 'Next week we will build a Notion and email workflow step by step.' },
    { t: 357, text: 'Thanks for watching. Subscribe and turn on notifications if you want more like this.' }
  ];

  return {
    tracks: TRACKS,
    ko: {
      meta: {
        title: '2027년 AI 트렌드 완전 정리 — 에이전트 · 온디바이스 · 일의 변화',
        channel: '테크 인사이트',
        durationSec: 388,
        url: 'https://www.youtube.com/watch?v=YTNoteDemo1',
        videoId: 'YTNoteDemo1'
      },
      cues: KO_CUES
    },
    en: {
      meta: {
        title: 'AI Trends 2027: Agents, On-Device AI & the Future of Work',
        channel: 'Tech Insight',
        durationSec: 388,
        url: 'https://www.youtube.com/watch?v=YTNoteDemo1',
        videoId: 'YTNoteDemo1'
      },
      cues: EN_CUES
    }
  };
});
