/**
 * YT Note — 설정 파일 / Freemium · Pro 확장 포인트
 * ---------------------------------------------------------------
 * · 이 파일 하나만 고치면 무료 체험 범위와 Pro 자리 표시 기능을 조정할 수 있습니다.
 * · 현재 정책(무료 체험): 모든 기능이 로컬에서 무료로 동작하며 결제·로그인·차단이 없습니다.
 *   `features` 의 `tier: 'pro'` 항목은 UI에 자물쇠 배지와 "출시 예정" 안내만 표시하는
 *   자리 표시(placeholder)입니다. 실제로 막지 않습니다.
 * · Pro 출시 시: `purchaseUrl` 에 결제/라이선스 페이지를 넣고, popup.js 의
 *   `isProUnlocked()` 한 곳에서만 잠금을 판단하도록 확장하면 됩니다.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YTNoteConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  return {
    appName: 'YT Note',
    version: '1.0.0',

    /* ------------------------------------------------------------ */
    /* 요금제 (제안)                                                  */
    /* ------------------------------------------------------------ */
    pricing: {
      model: 'freemium',
      freeTrialAllFeatures: true, // 무료 체험: 모든 무료 기능 제한 없음
      currency: 'USD',
      plans: [
        {
          id: 'lifetime',
          name: 'Lifetime',
          price: 9,
          period: 'one-time',
          badge: 'Best value',
          perks: ['모든 Pro 기능 영구 사용', '향후 Pro 업데이트 포함', '1회 결제 · 구독 없음']
        },
        {
          id: 'monthly',
          name: 'Monthly',
          price: 3,
          period: 'month',
          badge: '',
          perks: ['모든 Pro 기능', '언제든 해지']
        }
      ],
      // Pro 출시 후 연결할 결제/배포 페이지 자리 (비워 두면 "출시 예정" 안내만 표시)
      purchaseUrl: '',
      waitlistUrl: ''
    },

    /* ------------------------------------------------------------ */
    /* 기능 등급표                                                   */
    /* ------------------------------------------------------------ */
    features: {
      /* ---- Free: 지금 바로 동작 ---- */
      transcriptExtract: { tier: 'free', enabled: true },
      timestamps: { tier: 'free', enabled: true },
      promptHeader: { tier: 'free', enabled: true },
      markdownCopy: { tier: 'free', enabled: true },
      mdDownload: { tier: 'free', enabled: true },
      languageSwitch: { tier: 'free', enabled: true },

      /* ---- Pro: 자리 표시(placeholder) — UI 에만 노출 ---- */
      batchExport: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '📚',
        plan: '재생목록·채널의 여러 영상을 한 번에 .md/.csv로 일괄 내보내기 (ZIP)'
      },
      notionExport: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '🗂️',
        plan: 'Notion API 연동 — 영상마다 노트 페이지를 자동 생성하고 데이터베이스에 정리'
      },
      aiSummary: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '✨',
        plan: '내 API 키로 GPT·Claude·Gemini 요약을 팝업에서 원클릭 실행해 노트에 붙여 넣기'
      },
      obsidian: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '💎',
        plan: 'Obsidian 볼트 폴더로 자동 저장 (YAML front-matter, 태그, 백링크 지원)'
      },
      customTemplate: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '📝',
        plan: '내 마크다운 템플릿 저장·선택 (회의록, 강의노트, 리뷰용 등)'
      },
      srtExport: {
        tier: 'pro',
        enabled: false,
        placeholder: true,
        icon: '🎬',
        plan: 'SRT / VTT 자막 파일로 내보내기'
      }
    },

    /* ------------------------------------------------------------ */
    /* 무료 사용 한도 (현재는 모두 무제한 = 무료 체험)               */
    /* ------------------------------------------------------------ */
    limits: {
      free: {
        dailyExports: null,   // null = 무제한
        maxChars: null,       // null = 무제한
        maxVideoMinutes: null // null = 무제한
      }
    }
  };
});
