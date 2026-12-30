# UnitPrice — 단위당 최저가 배지

> 쿠팡 · 알리익스프레스 · 아마존 · 네이버 스마트스토어 상품 가격 옆에
> **100ml당 / 100g당 / 10매당 / 1개당** 진짜 단가를 자동으로 띄워 주는 Chrome Extension (Manifest V3).

- 외부 서버 / API / 원격 코드 **0개** — 파싱·계산·저장이 모두 브라우저 안에서 끝납니다.
- 요청 권한은 `storage` 하나뿐 (설정 동기화용).
- 한국어 / English UI, 라이트 / 다크 모드 지원.

---

## 1. 주요 기능

| 기능 | 설명 |
|---|---|
| **자동 단가 배지** | 상품 페이지의 제목과 현재 판매가를 읽어 가격 옆에 `100ml당 300원`, `$0.99 per 100g` 같은 작은 배지를 삽입합니다. |
| **정교한 수량 파서** | `500ml x 3개`, `1+1`, `2+1`, `100매 4팩`, `1.5kg`, `12 fl oz pack of 6`, `32 ct`, `pack of 3`, `1.5리터`, `30캡슐 2개입` 등 한국어/영어 복합 표기를 토큰으로 분해해 총량을 계산합니다. |
| **단위별 단가** | 용량(ml) → `100ml당`, 무게(g) → `100g당`, 매수(매/장/sheet) → `10매당`, 개수(개/입/팩/개입/ct/pack…) → `1개당`. 복합 상품은 주 단가 + 보조 단가(예: `100ml당` + `1개당`)를 함께 보여 줍니다. |
| **DOM 변경 대응** | `MutationObserver` + 350ms 디바운스, SPA URL 변경 감지, 중복 삽입 방지(가격 노드의 바로 다음 형제 배지 재사용·갱신). |
| **팝업 설정** | 자동 배지 ON/OFF 토글, 표시 통화 `자동 / KRW / USD`, 한국어 ↔ English 전환. 설정은 `chrome.storage.sync`에 저장되어 모든 기기로 동기화됩니다. |
| **수동 단가 비교 계산기** | 상품 A / B의 가격과 용량·수량을 입력하면 각 단가를 즉시 계산하고, **더 싼 쪽 카드를 초록색으로 강조 + `최저가` 배지 + 절약률(%)** 표시. 단위가 다르면(ml vs g) 비교 불가 안내, 통화가 다르면 통화 불일치 안내. |
| **개인정보 최소화** | 페이지 텍스트는 배지 계산에만 쓰고 어디에도 전송·저장하지 않습니다. |

### 지원 호스트 (`manifest.json` `content_scripts.matches`)

- `https://*.coupang.com/*`
- `https://*.aliexpress.com/*`
- `https://*.amazon.com/*`
- `https://smartstore.naver.com/*`

> 사이트 개편으로 셀렉터가 바뀌면 사이트별 셀렉터 목록(`content.js`의 `SITE_ADAPTERS`)과
> `[class*="price" i]` 범용 폴백이 순서대로 동작합니다.

---

## 2. 파일 구조

```
chrome-extensions/03-unit-price-badge/
├── manifest.json              # Manifest V3 (permissions: storage)
├── unit-parser.js             # 수량 파서 + 단가 계산 + 포맷/비교 (UMD: 전역 UnitParser / CommonJS)
├── content.js                 # 상품 페이지 배지 삽입, MutationObserver, storage 동기화
├── content.css                # 배지 스타일 (라이트/다크/모션 최소화)
├── popup.html                 # 팝업 UI (외부 스크립트 없음, CSP 안전)
├── popup.css                  # 팝업 스타일
├── popup.js                   # 설정 + A/B 비교 계산기 + 한/영 i18n
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png            # Pillow + numpy로 생성 (512px 마스터 → LANCZOS 다운스케일)
├── scripts/
│   └── make_icons.py          # 아이콘 재생성 스크립트
├── tests/
│   └── unit-parser.test.js    # 의존성 없는 Node 단위테스트 58개
└── README.md
```

---

## 3. 크롬에 로드하는 방법 (개발자 모드)

1. Chrome 주소창에 `chrome://extensions` 입력 후 Enter.
2. 오른쪽 상단 **개발자 모드** 스위치를 켭니다.
3. 왼쪽 위 **압축해제된 확장 프로그램을 로드합니다** 클릭.
4. 이 폴더(`chrome-extensions/03-unit-price-badge`)를 선택합니다.
5. 툴바의 퍼즐 아이콘 → **UnitPrice**를 고정(핀)하면 팝업을 바로 열 수 있습니다.
6. 쿠팡/아마존 등 지원 사이트의 상품 페이지를 열면 가격 옆에 배지가 표시됩니다.
   배지가 안 보이면 `chrome://extensions`에서 UnitPrice의 새로고침(↻) 후 페이지를 다시 로드하세요.

### 설정 & 사용

- **자동 단가 배지**: 끄면 모든 페이지의 배지가 즉시 제거됩니다.
- **표시 통화**: `자동`은 가격 문자열의 `₩/원` 또는 `$` 기호로 판단하고, 기호가 없으면 사이트 기본값(쿠팡·스마트스토어 KRW, 아마존·알리 USD)을 씁니다. `KRW`/`USD`를 고르면 그 통화로 강제 표시합니다(환율 변환은 하지 않음).
- **단가 비교 계산기**: `예시 채우기`로 데모를 바로 볼 수 있습니다.
  - 예: A `3,000` + `500ml x 3개` → `100ml당 200원`, B `4,500` + `1.5L` → `100ml당 300원` → **A가 100ml당 100원 더 저렴해요 · 약 33% 절약**.

---

## 4. 파싱 규칙 요약

1. **정규화**: NFKC(전각→반각), 소문자, `밀리리터→ml`, `리터→l`, `그램→g`, `킬로그램→kg`, `플 오즈→fl oz`, `개들이→개입`, `fl. oz.→fl oz`, 붙어 있는 배수(`500mlx3`→`500ml x3`) 분리.
2. **토큰화** (한 번의 스캔):
   - 번들: `1+1`(2개), `2+1`(3개), `1+1+1`(3개) → 합계 개수
   - `pack of 3` → 3개
   - 접두/접미 배수: `2x 500ml`, `500ml x 3`, `500ml*3`, `500ml×2`
   - 수량+단위: `500ml`, `1.5l`, `500g`, `1.5kg`, `16 oz`, `12 fl oz`, `100매`, `30롤`, `12개입`, `32 ct`, `3 packs`, `120정`, `30캡슐` …
3. **총량 계산**: 기본 용량/무게/매수 × (모든 개수·배수·번들 토큰의 곱). 예)
   - `500ml 3개입 x2` → 500ml × 6 = 3,000ml (6개)
   - `100매 4팩` → 100매 × 4 = 400매 (4팩)
   - `12 fl oz pack of 6` → 12 fl oz × 6 = 2,129.29ml
   - `100매 3팩 x 2` → 100 × 6 = 600매 (60개) → `10매당`
   - `2L 2개` → 4,000ml, 2개
4. **예외 처리**
   - 숫자만 있고 단위가 없으면(`ABC-123`, `프리미엄 쇼핑백`) → 파싱 실패(`no-quantity`)
   - `0ml` 같은 0 수량 → 실패
   - `12개월`(기간)은 개수로 세지 않음
   - `100 x 200 cm` 같은 치수 표기는 배수로 오인하지 않음 (`cm/mm/m/inch/ft/인치/호/평` 가드)
   - 가격이 0 이하이거나 숫자가 아니면 배지/계산 결과를 만들지 않음
5. **단가 공식**: `100ml당 = 가격 × 100 / 총 ml`, `100g당 = 가격 × 100 / 총 g`, `10매당 = 가격 × 10 / 총 매수`, `1개당 = 가격 / 총 개수`.
   - 통화 표기: KRW는 원 단위(100 이상 반올림, 그 미만 0.1 단위), USD는 최소 소수 2자리(0.1 미만은 3자리, 0.01 미만은 4자리).

### 알려진 한계

- `oz`는 `fl oz`가 아니면 무게(28.35g)로 해석합니다.
- `500ml + 100ml 증정`처럼 **서로 다른 용량의 덧셈**은 첫 번째 기본 용량만 사용합니다(증정 합산은 미지원).
- 통화 간 환율 변환은 하지 않습니다(수동 KRW/USD 선택은 표시 형식 전환).
- 사이트가 DOM 구조를 완전히 바꾸거나 이미지로 가격을 표시하면 배지가 표시되지 않을 수 있습니다. 이 경우 팝업의 수동 계산기를 사용하세요.

---

## 5. 검증 (테스트)

```bash
cd chrome-extensions/03-unit-price-badge

# 1) 문법 검사 (Node.js)
node --check unit-parser.js
node --check content.js
node --check popup.js
node --check tests/unit-parser.test.js

# 2) 단위테스트 (외부 패키지 0개)
node tests/unit-parser.test.js
```

최근 실행 결과: **문법 검사 4/4 통과, 단위테스트 58/58 통과**
(한국어 기본·복합 묶음, 영어/야드파운드, 예외 처리, 정규화·통화·포맷·비교 헬퍼 포함)

아이콘 재생성:

```bash
python3 scripts/make_icons.py   # Pillow + numpy 필요 → icons/icon16|48|128.png 생성
```

또한 헤드리스 Chromium에서 팝업 UI(한/영·KRW/USD·비교·불일치·토글·저장)와
가짜 쿠팡/아마존 PDP에서의 배지 삽입·MutationObserver 중복 방지·SPA 변경 갱신·
`chrome.storage` ON/OFF 동작을 확인했습니다.

---

## 6. Chrome Web Store 등록용 문구

### 6-1. 영문 (English)

- **Title (33자, 한도 45)**: `UnitPrice — Real Unit Price Badge`
- **Short description (132자, 한도 132)**: `See the real unit price (per 100 ml, 100 g, 10 sheets, or each) next to prices on Coupang, AliExpress, Amazon, and Naver SmartStore.`
- **Category**: Shopping · **Languages**: English, Korean
- **Detailed description**:

  > **Stop guessing which size is actually cheaper.**
  >
  > UnitPrice reads the product title and price on Coupang, AliExpress, Amazon, and Naver Smart Store, then places a small, unobtrusive badge right next to the price: **per 100 ml, per 100 g, per 10 sheets, or each**.
  >
  > **What it does**
  > • Automatic unit-price badge on product pages (e.g. `$0.47 per 100ml`, `₩200 per 100g`)
  > • Understands Korean and English bundle notation: `500ml x 3`, `1+1`, `100 sheets 4 packs`, `1.5kg`, `12 fl oz pack of 6`, `32 ct`, `pack of 3`, and more
  > • Smart bundle math — multiplies size by pack count, handles `1+1` / `2+1` deals, ignores dimensions like `100 x 200 cm`
  > • Popup unit-price calculator: compare Product A vs Product B side by side; the cheaper option is highlighted in green with the exact savings percentage
  > • Toggle the badge on/off and choose Auto / KRW / USD display currency
  > • Korean & English interface, light & dark mode
  >
  > **Privacy first**
  > • No account, no analytics, no external servers, no remote code
  > • All parsing and math happen locally in your browser
  > • Only permission requested: `storage` (to sync your two settings)
  >
  > **Good to know**
  > • Prices are not converted between currencies; the currency selector only changes formatting/detection
  > • UnitPrice adds a badge next to the existing price and never changes the price shown by the store
  >
  > A tiny tool for smarter grocery, household, and supplement shopping.

- **Permission justification**: `storage` — saves the user's badge on/off, currency, and language preferences and syncs them via Chrome Sync. No host permissions are requested beyond the content-script match patterns needed to show badges on the four supported shopping sites.
- **Remote code**: No, I am not using remote code.
- **Single purpose**: Computes and displays normalized unit prices for products on supported shopping sites and provides a local A/B unit-price calculator.
- **Data usage disclosures**: Does not collect or use user data; does not sell or transfer data to third parties; does not use or transfer data for purposes unrelated to the single purpose; does not determine creditworthiness or for lending purposes.

### 6-2. 국문 (Korean)

- **제목 (22자)**: `UnitPrice — 단위당 최저가 배지`
- **짧은 설명 (75자, 한도 132자)**: `쿠팡·알리익스프레스·아마존·네이버 스마트스토어 상품 가격 옆에 100ml당·100g당·10매당·1개당 진짜 단가를 자동으로 표시합니다.`
- **카테고리**: 쇼핑 · **언어**: 한국어, English
- **상세 설명**:

  > **"1.5L가 진짜 더 싼 걸까?" 이제 눈으로 계산하지 마세요.**
  >
  > UnitPrice는 쿠팡, 알리익스프레스, 아마존, 네이버 스마트스토어 상품 페이지의 제목과 판매가를 읽어, 가격 옆에 작고 깔끔한 **단위당 가격 배지**를 자동으로 붙여 줍니다. `100ml당`, `100g당`, `10매당`, `1개당` 중 상품에 맞는 기준으로 표시합니다.
  >
  > **주요 기능**
  > • 상품 가격 옆 자동 단가 배지 (예: `100ml당 300원`, `10매당 200원`, `1개당 1,500원`)
  > • 한국어·영어 복합 표기 파싱: `500ml x 3개`, `1+1`, `2+1`, `100매 4팩`, `1.5kg`, `1.5리터`, `12 fl oz pack of 6`, `32 ct`, `pack of 3`, `120정`, `30캡슐 2개입` 등
  > • 묶음 수량 자동 계산 — `500ml 3개입 x 2` → 3,000ml, `100매 4팩` → 400매
  > • `100 x 200 cm` 같은 치수, `12개월` 같은 기간, 단위 없는 숫자는 단가로 오인하지 않음
  > • **단가 비교 계산기**: 상품 A와 B를 나란히 입력하면 더 싼 쪽을 초록색으로 강조하고 `최저가` 배지와 절약률(%)을 표시
  > • 배지 ON/OFF 토글, 표시 통화 `자동 / KRW / USD`
  > • 한/영 전환, 라이트·다크 모드, 모션 최소화 설정 대응
  >
  > **개인정보 보호**
  > • 계정·분석 도구·외부 서버·원격 코드 없음
  > • 모든 파싱과 계산은 사용자의 브라우저 안에서만 처리
  > • 요청 권한은 `storage` 하나뿐 (설정 동기화용)
  >
  > **참고**
  > • 통화 간 환율 변환은 하지 않으며, 통화 설정은 표시 형식/자동 감지에만 사용됩니다
  > • 기존에 표시된 판매가를 바꾸지 않고, 그 옆에 참고용 배지만 추가합니다

---

## 7. 수익 모델 (무료 + 제휴 링크 / Pro CSV)

### 7-1. 무료 (Free)

- 지원 4개 사이트 자동 단가 배지
- 팝업 A/B 단가 비교 계산기 (무제한, 저장 없음)
- 배지 ON/OFF, 통화 자동/KRW/USD, 한/영
- 외부 서버 없이 100% 로컬 동작 (무료 사용자 데이터 수집 없음)

### 7-2. 제휴 링크 (Affiliate)

- **쿠팡 파트너스**, **네이버 커넥트(쇼핑 커넥트)**, **AliExpress Portals**, **Amazon Associates** 제휴 링크를 활용합니다.
- 적용 위치(예정, 모두 **"제휴 링크" 명시 + 클릭 시에만** 이동):
  - 팝업 비교 계산기 결과 아래 "이 단가로 최저가 상품 보기" 링크
  - Pro 비교표 CSV의 상품 링크 컬럼(제휴 링크 포함 사실을 파일 헤더·UI에 고지)
- 원칙: 상품 페이지의 기존 링크를 몰래 바꾸지 않고, 배지/가격을 조작하지 않으며, 광고임을 숨기지 않습니다. 쿠팡 파트너스·아마존 어소시에이트·AliExpress·네이버 커넥트 각 프로그램의 표시 의무와 Chrome Web Store의 제휴 고지 정책을 준수합니다.
- 수익 구조: CPS(구매 건당 1~10% 내외, 프로그램별 상이). 설치 사용자 대비 실제 구매 전환은 낮게 잡아도 객단가가 큰 생필품·보충제 카테고리에서 누적됩니다.

### 7-3. Pro 구독 — 단가 비교표 CSV 내보내기 포함

권장 가격: **월 ₩2,900 / $2.99**, **연 ₩29,000 / $29** (Chrome Web Store 결제 또는 외부 결제 연동; 결제 정보는 결제 대행사가 처리하고 확장은 카드 정보를 보지 않음).

| 기능 | Free | Pro |
|---|:---:|:---:|
| 4개 사이트 자동 단가 배지 | ✅ | ✅ |
| 팝업 A/B 비교 계산기 | ✅ | ✅ |
| 통화 자동/KRW/USD, 한/영 | ✅ | ✅ |
| **비교표 저장 & CSV 내보내기** (상품명·가격·용량·단가·절약률·링크) | — | ✅ |
| **비교 히스토리** (최근 50개 비교, 로컬 저장) | — | ✅ |
| **커스텀 단가 기준** (예: `250ml당`, `50g당`, `100매당`) | — | ✅ |
| **검색/목록 페이지 배지** (지원 사이트 리스트에서 단가 표시) | — | ✅ |
| **환율 수동 설정** (1 USD = ₩ 입력 → 통화 통일 비교) | — | ✅ |
| 제휴 링크 숨김(광고 없는 쾌적한 UI) | — | ✅ |
| 우선 지원(이메일) | — | ✅ |

> CSV 비교표 예시 컬럼: `product_name,site,price,currency,spec,base_unit,unit_price,savings_pct,url,checked_at`
> Pro의 "환율 수동 설정"은 외부 API 없이 사용자가 입력한 환율을 로컬에 저장하는 방식이라 무료 버전의 "외부 서버 0개" 원칙을 유지합니다.

### 7-4. 간단한 수익 가정 (가정치, 검증 전)

| 항목 | 보수적 가정 | 계산 |
|---|---|---|
| 활성 사용자 (MAU) | 10,000명 | — |
| Pro 전환율 | 1.5% | 150명 |
| Pro 월 매출 | ₩2,900 | 150 × 2,900 = **₩435,000 / 월** |
| 제휴 수익 | 활성 10% × 월 1건 × 3% × 객단가 ₩30,000 | 1,000 × 0.03 × 30,000 = **₩900,000 / 월** (가정) |
| 합계 | — | 약 **₩1.3M / 월** (MAU 1만 기준) |

> 전환율·제휴 클릭률은 카테고리와 트래픽원에 따라 크게 달라지므로, 출시 후 실제 지표로 보정해야 합니다.

---

## 8. 개인정보처리방침 초안 (Privacy Policy Draft)

> 시행일: 2026-12-30 · 버전 1.0
> 배포 전 `[개발자명/법인명]`, `[문의 이메일]`, `[개인정보 보호책임자]`를 실제 정보로 치환하고 공개 URL에 게시한 뒤 Chrome Web Store 개발자 센터에 등록하세요.

### 8-1. 국문

**UnitPrice(이하 "확장 프로그램")는 사용자의 개인정보를 수집하지 않습니다.**

1. **처리하는 정보**
   - 확장 프로그램은 설정값(배지 표시 ON/OFF, 표시 통화, 언어)만 `chrome.storage.sync`에 저장합니다. 이 값은 사용자의 Chrome 계정 동기화를 통해 기기 간에 동기화되며 개발자의 서버로 전송되지 않습니다.
   - 상품 페이지의 제목·가격·수량 텍스트는 단가 계산과 배지 표시를 위해서만 사용자의 기기 안에서 일시적으로 처리되며, 외부로 전송·저장되지 않습니다.
   - 계정, 이름, 이메일, 위치, 방문 기록, 결제 정보 등 개인을 식별할 수 있는 정보는 일체 수집하지 않습니다.
2. **외부 통신**
   - 확장 프로그램은 외부 서버·API·분석 도구를 호출하지 않습니다. 원격 코드를 불러오지 않습니다.
   - 제휴 링크(선택)를 사용자가 직접 클릭하는 경우에만 해당 쇼핑몰/제휴 플랫폼으로 이동하며, 그 이후에는 해당 사이트의 개인정보처리방침이 적용됩니다.
3. **제3자 제공**
   - 수집하는 개인정보가 없으므로 제3자에게 판매·공유·제공하는 정보가 없습니다.
4. **보관 및 삭제**
   - 설정값은 사용자의 Chrome 브라우저(Chrome Sync)에만 저장됩니다. 확장 프로그램을 삭제하거나 `chrome://extensions` → UnitPrice → 세부정보에서 사이트 데이터를 지우면 즉시 삭제됩니다.
5. **아동의 개인정보**
   - 만 14세 미만 아동을 대상으로 하지 않으며 아동의 개인정보를 의도적으로 수집하지 않습니다.
6. **권한 설명**
   - `storage`: 설정값 저장 및 동기화에만 사용합니다.
   - 콘텐츠 스크립트 호스트 권한(쿠팡·알리익스프레스·아마존·네이버 스마트스토어): 해당 상품 페이지에서 가격 옆 단가 배지를 표시하기 위해서만 사용합니다.
7. **유료 기능(Pro) 결제**
   - Pro 구독 결제는 Chrome Web Store 또는 별도 결제 대행사를 통해 처리되며, 확장 프로그램은 카드 번호 등 결제 수단 정보를 수집·저장하지 않습니다.
8. **방침 변경**
   - 본 방침이 변경되면 확장 프로그램 업데이트 노트 또는 본 페이지에 시행일과 함께 공지합니다.
9. **문의**
   - 개발자: `[개발자명/법인명]` · 이메일: `[문의 이메일]`

### 8-2. English (short form)

**UnitPrice does not collect personal data.**

- **Settings**: Only your preferences (badge on/off, display currency, language) are stored in `chrome.storage.sync` and synced through your own Chrome account. They are never sent to the developer.
- **Page content**: Product titles, prices, and quantity text are processed locally in your browser solely to compute and display unit-price badges. Nothing is transmitted or stored externally.
- **No external servers / analytics / remote code**: The extension makes no network requests and loads no remote code. Affiliate links (if enabled) are followed only when you explicitly click them; the destination store's own privacy policy then applies.
- **No third-party sharing**: We have no personal data to sell, share, or transfer.
- **Retention & deletion**: Settings stay in your browser and are removed when you uninstall the extension or clear its site data.
- **Permissions**: `storage` — settings sync only. Content-script host access (Coupang, AliExpress, Amazon, Naver Smart Store) — display unit-price badges on product pages only.
- **Pro payments**: Processed by the Chrome Web Store or a payment processor; the extension never sees card details.
- **Contact**: `[Developer name]` · `[contact email]`

---

## 9. 배포 전 체크리스트 (참고)

- [ ] 실제 사이트 4곳에서 셀렉터/배지 위치 최종 확인 (특히 스마트스토어·알리 개편 대응)
- [ ] Chrome Web Store용 1280×800 스크린샷 5장 + 440×280 프로모션 타일 준비
- [ ] 개인정보처리방침의 `[개발자명]`·`[문의 이메일]` 치환 후 공개 URL 게시
- [ ] 제휴 프로그램 가입/승인 및 제휴 고지 문구 확정 (Pro CSV 포함)
- [ ] Pro 결제 연동 시 `storage` 외 권한 추가 여부 재검토 (최소 권한 유지)
- [ ] 스토어 제출은 본 작업 범위에서 수행하지 않음 (외부 업로드·배포·GitHub 푸시 금지)
