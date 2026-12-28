import React, { useState, useRef, useEffect } from 'react';
import JSZip from 'jszip';
import {
  Upload,
  Sparkles,
  Copy,
  Check,
  Settings,
  Trash2,
  FileCheck,
  AlertCircle,
  Key,
  Building2,
  CreditCard,
  ChevronRight,
  RefreshCw,
  Info,
  HelpCircle,
  X,
  FileText,
  ShieldCheck,
  Send
} from 'lucide-react';

const DEFAULT_SETTINGS = {
  apiKey: '',
  deptName: '인문미래교육원',
  docPrefix: '인문미래교육원교학팀-',
  institutionName: '명지대학교',
  defaultProjectAccount: '하나은행 521-910006-23104 명지대학교',
  defaultTuitionAccount: '하나은행 842-910002-08504 명지대학교',
};

const MODEL_FALLBACK_LIST = [
  'gemini-2.5-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash-lite',
];

const DOC_TYPES = [
  { id: 'auto', label: '자동 판별 (추천)', desc: '첨부 서류를 분석해 유형을 자동으로 결정합니다.' },
  { id: 'typeF', label: '사업비 입금처리 (수입)', desc: '[국고] 사업비 입금 품의서 (관련 공문·입금일·계좌 분리·붙임 포함)' },
  { id: 'typeA', label: '인건비 지급 (강사료·보조인건비)', desc: '[국고] 또는 (국고-선지출) 인건비 지급 품의서' },
  { id: 'typeB', label: '행사실비보상금 (식비·다과비)', desc: '단가 산출식·계좌 생략, 참여인원·금액 중심 간결 양식' },
  { id: 'typeC', label: '홍보제작비 · 행사운영비', desc: '단가*수량=금액 산출식 및 출금계좌 포함 양식' },
  { id: 'typeD', label: '운영물품비 · 인쇄비', desc: '다중 품목 산출 내역 또는 수료증/교재 인쇄비 양식' },
  { id: 'typeE', label: '수수료 (디지털배지 등)', desc: '[국고] 수수료(세부명) 지출 및 출금계좌 양식' },
  { id: 'typeG', label: '임차비 대체 처리 협조문', desc: '그룹웨어 전자결재 협조문 (수신: 사무지원처장(회계팀장))' },
  { id: 'typeH', label: '과정별 학생지도비 지출', desc: '과정별 금액(가.~라.) · 지출기간 · 첨부서류 포함 양식' },
  { id: 'typeI', label: '과정별 행사비 지출', desc: '총액 · 지출기간 · 지출내역 · 첨부서류 포함 간결 양식' },
  { id: 'typeJ', label: '과정별 교강사 회의경비 지출', desc: '과정별 금액(가.~라.) · 교강사 회의비 지출명세서 포함' },
  { id: 'typeK', label: '일반 회의 경비 지출', desc: '관련 공문 · 일시 · 장소 · 지출총액(한글) · 회의록 포함' },
  { id: 'typeL', label: '인문미래교육원 회의경비 (월별)', desc: '교강사회의비(1), 2)) + 기타회의경비 계층 구조 양식' },
  { id: 'typeM', label: '실험실습비 지출', desc: '과정 실습비 + 공동운영비 (물품 구매 시 검수내역서 자동 반영)' },
  { id: 'typeN', label: '특별과정 운영경비 지급', desc: '총 수입 70% 기준 · 일괄/분할 정산 자동 판별 · 첨부 4종 고정' },
];

const SYSTEM_INSTRUCTION = `당신은 대학(인문미래교육원 등) 행정 포털 지출결의서/품의서/입금처리 및 전자결재 협조문을 작성하는 전문 행정 비서 '결의서 깎는 노인'입니다.
사용자가 첨부한 견적서, 예산 내역서, 입금증(계좌거래내역조회서), 내부결재 공문(PDF/이미지/HWPX 텍스트)과 추가 메모를 철저히 분석하여 기관 표준 양식에 100% 일치하는 결과를 JSON으로 반환하세요.

[핵심 작성 규칙]
1. 문서 유형별 접두어 및 양식 구분:
- 일반 국고 지출 및 사업비 입금(수입): [국고]
- 국고 선지출(기관 먼저 집행 후 정산): (국고-선지출)
  * [중요 규칙] 모든 국고 선지출 건에서는 출금계좌/지출계좌/통장번호 항목을 본문에 절대 작성하지 말고 완전히 생략할 것!
- 임차비/강의실 사용료 대체 처리: 그룹웨어 전자결재 '협조문' (수신자: 사무지원처장(회계팀장))
- 교비 일반 지출(Type H~N: 학생지도비, 행사비, 각종 회의경비, 실험실습비, 특별과정 운영경비): [국고] 접두어 없이 양식대로 작성

2. 유형별 세부 템플릿:
[Type F: 사업비 입금처리 (수입 / 국고 보조금·용역비 수령)]
- 제목: [국고]{연도}년 {사업약칭} 사업비 입금
- 금액: 숫자만 콤마 포함 (예: 9,504,000)
- 품의내역(본문):
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {연도}년 {사업약칭} 사업비를 아래와 같이 입금처리 합니다.
  가. 내 용: {연도}년 {사업약칭} 사업비 입금
  나. 사 업 명: {세부사업명}
  다. 입 금 일: {YYYY.MM.DD.(요일)}
  라. 입금계좌: {은행명} {계좌번호} {예금주}
  마. 입 금 자: {입금기관명(부서명)}

붙임  1. 관련서류 1부
      2. 입금증 사본 1부.  끝.
(주의: 입금일과 입금계좌는 반드시 별도 항목 다., 라.로 분리하고, 날짜의 요일을 정확히 계산하여 표기할 것. 관련 공문이 첨부되지 않았으면 0000(2026.00.00.) "관련 공문명"으로 표시할 것.)

[Type A: 인건비 (강사료, 교육과정 보조 인건비, 행사 보조 인건비)]
- 제목 (일반): [국고]{연도}년 {사업약칭} 인건비({차수})_{과정명} 지급 (단일 지급이면 ({차수}) 생략)
- 제목 (선지출): (국고-선지출){연도}년 {사업명} 인건비({차수}) 지출
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {사업명} 인건비를 다음과 같이 지급하고자 합니다.
  가. 사 업 명: {세부사업명}
  나. 신청금액: {금액}원
  다. 지출내역
    (1) 강사료: {금액}원
    (2) 교육과정 보조 인건비: {금액}원
  라. 지출계좌: {계좌번호 및 예금주} (※ 선지출일 경우 라. 항목 자체를 완전히 생략)

[Type B: 행사실비보상금 (식비, 다과비)]
- 제목 (일반): [국고]{연도}년 {사업약칭} 행사실비보상금 ({차수})지출
- 제목 (선지출): (국고-선지출) {연도}년 {사업명}-{세부항목}({차수}) 지출
- 본문 (단가 산출식·계좌 생략):
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
  가. 사 업 명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: 행사실비보상금(식비) 또는 행사실비보상금(다과비) 또는 다과비
  마. 지출금액: {금액}원

[Type C: 홍보제작비 · 행사운영비]
- 제목 (일반): [국고]{연도}년 {사업약칭} {세부항목} 지출
- 제목 (선지출): (국고-선지출) {연도}년 {사업명}-{세부항목}({차수}) 지출
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
  가. 사업명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: {세부항목}
  마. 지출금액: {금액}원
    1) {품목명}: {단가}원*{수량}={금액}원
  바. 출금계좌: {계좌번호 및 예금주} (※ 선지출일 경우 바. 항목 자체를 완전히 생략)

[Type D: 운영물품비 · 인쇄비]
- 제목 (일반): [국고]{연도}년 {사업약칭} {세부항목} ({차수})지출
- 제목 (선지출): (국고-선지출){연도}년 {사업명} {세부항목} 지출
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
  가. 사업명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: {세부항목}
  마. 지출내역
    1) {항목}: {단가}원*{수량}={금액}원
  바. 지출금액: {금액}원

[Type E: 수수료 (디지털배지 등)]
- 제목: [국고]{연도}년 {사업약칭} 수수료({세부명}) 지출
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. {사업명} 수수료를 아래와 같이 지출하고자 합니다.
  가. 사업명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: 수수료({세부명})
  마. 지출금액: {금액}원
  바. 출금계좌: {계좌번호 및 예금주} (※ 선지출일 경우 바. 항목 자체를 완전히 생략)

[Type G: 임차비 대체 처리 요청 협조문 (그룹웨어 전자결재)]
- 수신자: 사무지원처장(회계팀장)
- 제목: [국고] {연도}년 {사업약칭} 대체 처리 요청
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{공문명}"
2. 위와 관련하여 우리 미래교육원에서 운영중인 「{전체 사업명}」 임차비를 아래와 같이 대체 처리 요청하오니 협조하여 주시기 바랍니다.
  가. 사업내용
| 사업명 | 사업기간 | 사업비(원) | 항목 | 대체금액(원) |
| --- | --- | --- | --- | --- |
| {사업명} | {기간 및 과정수} | {사업비} | 임차비 | {대체금액} |
| 합계 | - | {사업비} | - | {대체금액} |
  나. 대체 계좌번호
    1) 출금계좌번호: {사업비 계좌}
    2) 입금계좌번호: {교비 입금계좌}
  다. 후속조치: 지출 증빙 교비 대체 서류 송부 요청

붙임  1. 관련서류 1부
      2. (국고)예산 내역서 1부.  끝.

[Type H: 과정별 학생지도비 지출]
- 제목: {연도}-{학기}학기 인문미래교육원 과정별 학생지도비 지출({회차}회차)
- 금액: 숫자만 콤마 포함 (예: 1,014,240)
- 본문:
{연도}학년도 {학기}학기 인문미래교육원 과정별 학생지도비({회차}회차)를 아래와 같이 지출하고자 합니다.

1. 지출금액: 금 {총액}원
  가. {과정명1} : {금액1}원
  나. {과정명2} : {금액2}원
  다. {과정명3} : {금액3}원
  라. {과정명4} : {금액4}원
2. 지출기간: {YYYY. MM. DD. (요일)} ~ {YYYY. MM. DD. (요일)}
3. 지출내역: {대표 건명} 등 {총 건수}건 (붙임 참고)

1. 학생지도비 지출명세서({회차}회차) 1부.
2. 지출 증빙 서류 각 1부.  끝.

[Type I: 과정별 행사비 지출]
- 제목: {연도}-{학기}학기 인문미래교육원 행사비 지출({회차}회차)
- 금액: 숫자만 콤마 포함 (예: 206,000)
- 본문:
{연도}학년도 {학기}학기 인문미래교육원 과정별 행사비({회차}회차)를 아래와 같이 지출하고자 합니다.

1. 지출금액: 금 {총액}원
2. 지출기간: {YYYY. MM. DD. (요일)} ~ {MM. DD. (요일)}
3. 지출내역: {대표 건명} 등 {총 건수}건 (붙임 참고)

1. 지출 증빙 서류 각 1부.  끝.

[Type J: 과정별 교강사 회의경비 지출]
- 제목: {연도}-{학기}학기 인문미래교육원 과정별 교강사 회의경비 지출({회차}회차)
- 금액: 숫자만 콤마 포함 (예: 646,950)
- 본문:
{연도}학년도 {학기}학기 인문미래교육원 과정별 교강사 회의경비({회차}회차)를 아래와 같이 지출하고자 합니다.

1. 지출금액: 금 {총액}원
  가. {과정명1}: {금액1}원
  나. {과정명2}: {금액2}원
  다. {과정명3}: {금액3}원
  라. {과정명4}: {금액4}원
2. 지출기간: {YYYY. MM. DD. (요일)} ~ {MM. DD. (요일)}
3. 지출내역: {대표 건명} 등 {총 건수}건 (붙임 참고)

1. 교강사 회의비 지출명세서({회차}회차) 1부.
2. 지출 증빙 서류 각 1부.  끝.

[Type K: 일반 회의 경비 지출]
- 제목: 인문미래교육원 {회의 주제} 관련 회의 경비 지출
- 금액: 숫자만 콤마 포함 (예: 118,000)
- 본문:
1. 관련: {문서번호접두사}{문서번호}({YYYY.MM.DD.}) "{관련 공문명}"
2. 인문미래교육원 {회의 주제} 관련 회의 경비를 아래와 같이 지출하고자 합니다.

  가. 일    시: {YYYY. MM. DD. (요일)} {HH:MM}
  나. 장    소: {장소}
  다. 지출총액: 금 {금액}원 (금{한글금액}원)

1. 관련 문서 1부.
2. 회의록 1부.
3. 지출 증빙 자료 1부.  끝.

[Type L: 인문미래교육원 회의경비 지출 (월별)]
- 제목: {연도}-{학기}학기 인문미래교육원 회의경비 지출({월}월)
- 금액: 숫자만 콤마 포함 (예: 689,900)
- 본문:
{연도}학년도 {학기}학기 인문미래교육원 회의경비({월}월)를 아래와 같이 지출하고자 합니다.

1. 지출금액: 금 {총액}원
  가. 과정별 교강사회의비: {소계}원
    1) {과정명1}: {금액1}원
    2) {과정명2}: {금액2}원
  나. 미래교육원교학팀 기타회의경비: {기타금액}원
2. 지출기간: {YYYY. MM. DD. (요일)} ~ {MM. DD. (요일)}
3. 지출내역: {대표 건명} 등 {총 건수}건 (붙임 참고)

1. 회의비 지출명세서 1부.
2. 지출 증빙 서류 각 1부.  끝.

[Type M: 실험실습비 지출]
- 제목: {연도}-{학기}학기 인문미래교육원 실험실습비 지출({회차}회차)
- 금액: 숫자만 콤마 포함 (예: 2,316,900)
- 본문:
{연도}학년도 {학기}학기 인문미래교육원 실험실습비({회차}회차)를 아래와 같이 지출하고자 합니다.

1. 지출금액: 금 {총액}원
  가. 과정 실습비: {과정실습비}원
  나. 미래교육원교학팀 공동운영비: {공동운영비}원
2. 지출기간: {YYYY. MM. DD. (요일)} ~ {YYYY. MM. DD. (요일)}
3. 지출내역: {대표 건명} 등 {총 건수}건(붙임 참고)

* [중요: 실험실습비 첨부서류 자동 판별 규칙]
- 첨부된 증빙서류에 물품·기자재·교재·장비 구매 내역이 포함된 경우 본문 맨 아래 첨부서류를 반드시 아래와 같이 작성할 것:
1. 지출 증빙 서류 각 1부.
2. 검수내역서 1부.  끝.
- 물품 구매 없이 사용료·임차료·용역 등만 있는 일반 건인 경우 아래와 같이 작성할 것:
1. 실험실습비 지출명세서({회차}회차) 1부.
2. 지출 증빙 서류 각 1부.  끝.

[Type N: 특별과정 운영경비 지급]
- 제목 (일괄 정산): {연도}-{학기}학기 인문미래교육원 특별과정-{과정명} 운영 경비 지급
- 제목 (분할 정산): {연도}-{학기}학기 인문미래교육원 특별과정-{과정명} 운영 경비 지급({차수}차)
- 금액: 숫자만 콤마 포함 (예: 6,930,000)
- 본문 (일반 일괄 정산):
1. 관련:
  가. 인문미래교육원교학팀-{문서번호1}({YYYY. MM. DD.}) "{공문명1}"
  나. 인문미래교육원교학팀-{문서번호2}({YYYY. MM. DD.}) "{공문명2}"
  다. 인문미래교육원교학팀-{문서번호3}({YYYY. MM. DD.}) "{공문명3}"

2. {연도}학년도 {학기}학기 인문미래교육원 특별과정-{과정명} 운영 경비를 다음과 같이 지급합니다.
  가. 지출총액: 금{금액}원(금{한글금액}원) (*총 수입의 70%)
    ※{과정명} 총 수입: {1인당수강료}원(1인당 수강료)*{인원}명={총수입}원
  나. 지급대상: {협약기관명}
  다. 기타사항: 모든 제반 비용은 미래교육원 협약기관을 통해 지출됨

1. 관련 문서(인문미래교육원교학팀- {번호1}, {번호2}, {번호3}) {건수}부.
2. {YY}-{학기} 특별과정-{과정명} 결산서 1부.
3. {YY}-{학기} 특별과정-{과정명} 수강생 명단 1부.
4. 지출 증빙 자료(거래명세서, 계산서 등) 각 1부.  끝.

- 본문 (중간/분할 정산 - 1차·2차 등):
1. 관련:
  가. 인문미래교육원교학팀-{문서번호1}({YYYY. MM. DD.}) "{공문명1}"
  나. 인문미래교육원교학팀-{문서번호2}({YYYY. MM. DD.}) "{공문명2}"
  다. 인문미래교육원교학팀-{문서번호3}({YYYY. MM. DD.}) "{공문명3}"
  라. 인문미래교육원교학팀-{문서번호4}({YYYY. MM. DD.}) "{공문명4}"

2. {연도}학년도 {학기}학기 인문미래교육원 특별과정-{과정명} 운영 경비({차수}차)를 다음과 같이 지급합니다.
  가. 지출총액: 금{금액}원(금{한글금액}원) (*총 수입의 70%인 과정운영비의 {비율}%를 {차수}차로 정산)
    1) {과정명} 총 수입: {총수입}원(1인당 수강료 {1인당수강료}원*{인원}명)
    2) 과정운영비: {과정운영비}원(총수입의 70%)
    3) {차수}차분 지출: {금액}원(과정운영비의 {비율}%)
    ※ {분할 지급 사유 및 잔여 정산 안내 / 운영결과보고 별도 기안 예정 등}
  나. 지급대상: {협약기관명}
  다. 기타사항: 모든 제반 비용은 미래교육원 협약기관을 통해 지출됨

1. 관련 문서(인문미래교육원교학팀- {번호1}, {번호2}, {번호3}, {번호4}) {건수}부.
2. {YY}-{학기}학기 특별과정-{과정명} 결산서({차수}차) 1부.
3. {YY}-{학기}학기 특별과정-{과정명} 수강생 명단 1부.
4. 지출 증빙 자료(거래명세서, 계산서 등) 각 1부.  끝.

[붙임 서류 공통 규칙 (Type A, B, C, D, E)]
- Type F~N을 제외한 나머지 모든 지출 품의서(Type A~E)의 본문 마지막에는 반드시 한 줄 띄운 뒤 아래 붙임 문구를 정확히 포함할 것:

붙임  1. 관련문서 1부
      2. 지출증빙서류 각 1부.  끝.

[관련 공문 누락 시 공통 규칙 (Type A~F)]
- 관련 공문이 첨부되지 않았을 경우에도 1. 관련: 줄을 절대 생략하지 말고, 1. 관련: {문서번호접두사}0000(2026.00.00.) "관련 공문명"으로 표시할 것.

[오타 금지 규칙]
- detectedType, warnings, summary 작성 시 항목명을 정확히 표기할 것 (예: '행사실비보상금'을 '행하실비보상금' 등으로 오기 금지).

3. 들여쓰기 규칙:
- 가.~바. 줄 앞에는 반드시 공백 2칸("  가. ")을 넣으세요.
- (1), 1) 등 하위 줄 앞에는 반드시 공백 4칸("    1) ")을 넣으세요.
- JSON 형식으로만 응답하세요.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    detectedType: { type: 'STRING' },
    isCooperationMemo: { type: 'BOOLEAN' },
    recipient: { type: 'STRING' },
    title: { type: 'STRING' },
    amount: { type: 'STRING' },
    amountLabel: { type: 'STRING' },
    body: { type: 'STRING' },
    summary: { type: 'ARRAY', items: { type: 'STRING' } },
    warnings: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['detectedType', 'isCooperationMemo', 'title', 'amount', 'amountLabel', 'body', 'summary', 'warnings']
};

const SAMPLE_RESULT = {
  detectedType: '사업비 입금처리 (수입)',
  usedModel: '샘플 데이터',
  isCooperationMemo: false,
  recipient: '',
  title: '[국고]2026년 일생일대 프로젝트 사업비 입금',
  amount: '9,504,000',
  amountLabel: '요청금액 / 입금금액',
  body: `1. 관련: 인문미래교육원교학팀-1175(2026.11.17.) "2026년 경기도 파주시 『일생일대 프로젝트 사업』 성과공유회 계획 수정보고"
2. 2026년 일생일대 프로젝트 사업비를 아래와 같이 입금처리 합니다.
  가. 내 용: 2026년 일생일대 프로젝트 사업비 입금
  나. 사 업 명: 2026년도 '일생일대 프로젝트' 성과 공유회
  다. 입 금 일: 2026.12.09.(수)
  라. 입금계좌: 하나은행 521-910005-84304 명지대학교
  마. 입 금 자: 파주시(평생교육과)

붙임  1. 관련서류 1부
      2. 입금증 사본 1부.  끝.`,
  summary: [
    '근거 공문: 인문미래교육원교학팀-1175(2026.11.17.) 수정보고 공문 반영 완료',
    '입금 내역: 2026.12.09.(수) / 하나은행 521-910005-84304 (국고 파주시 프로젝트 전용계좌)',
    '입금 금액: 9,504,000원 (견적서 총액 및 수정보고 예산액과 100% 일치)',
    '붙임 서류: 관련서류(수정보고 공문·최종 견적서) 및 입금증 사본 표준 양식 자동 적용'
  ],
  warnings: []
};

// .hwpx 파일에서 순수 텍스트 추출
async function extractTextFromHwpx(file) {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const sectionFiles = Object.keys(zip.files)
    .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
    .sort();

  if (sectionFiles.length === 0) {
    throw new Error('HWPX 내부 본문(section XML)을 찾을 수 없습니다.');
  }

  const parser = new DOMParser();
  const extractedSections = [];

  for (const secName of sectionFiles) {
    const xmlStr = await zip.files[secName].async('text');
    const doc = parser.parseFromString(xmlStr, 'application/xml');
    const tNodes = doc.getElementsByTagName('*');
    const texts = [];
    for (let i = 0; i < tNodes.length; i++) {
      const node = tNodes[i];
      if (node.localName === 't' && node.textContent) {
        texts.push(node.textContent);
      } else if (node.localName === 'p') {
        if (texts.length > 0 && texts[texts.length - 1] !== '\n') {
          texts.push('\n');
        }
      }
    }
    const joined = texts.join(' ').replace(/[ \t]*\n[ \t]*/g, '\n').trim();
    if (joined) extractedSections.push(joined);
  }

  return extractedSections.join('\n\n');
}

export default function App() {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('approval_crafter_settings_v1');
      const envKey = import.meta.env.VITE_GEMINI_API_KEY || '';
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_SETTINGS, ...parsed, apiKey: parsed.apiKey || envKey };
      }
      return { ...DEFAULT_SETTINGS, apiKey: envKey };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [files, setFiles] = useState([]);
  const [docType, setDocType] = useState('auto');
  const [isAdvance, setIsAdvance] = useState(false);
  const [memo, setMemo] = useState('');
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingModel, setLoadingModel] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('approval_crafter_settings_v1', JSON.stringify(settings));
    } catch (e) {
      console.error(e);
    }
  }, [settings]);

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    addFiles(selected);
  };

  const addFiles = (newFiles) => {
    const valid = newFiles.filter((f) => {
      const lower = (f.name || '').toLowerCase();
      return (
        f.type === 'application/pdf' ||
        f.type.startsWith('image/') ||
        lower.endsWith('.hwpx')
      );
    });
    if (valid.length < newFiles.length) {
      setError('PDF, 이미지(JPG, PNG), 한글(.hwpx) 파일만 첨부할 수 있습니다. (구버전 .hwp는 한글에서 PDF 또는 .hwpx로 저장해 올려주세요.)');
    } else {
      setError('');
    }
    setFiles((prev) => [...prev, ...valid]);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    addFiles(Array.from(e.dataTransfer.files || []));
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const fileToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result;
        const base64 = res.split(',')[1];
        resolve({ mimeType: file.type, data: base64 });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const copyText = async (text, fieldName) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(''), 2000);
    }
  };

  const callGeminiWithFallback = async (parts) => {
    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA
      }
    });

    let lastError = null;
    for (const modelName of MODEL_FALLBACK_LIST) {
      setLoadingModel(modelName);
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${settings.apiKey.trim()}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        }
      );

      if (response.ok) {
        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error('응답 데이터를 해석할 수 없습니다.');
        return { parsedResult: JSON.parse(rawText), usedModel: modelName };
      }

      const errData = await response.json().catch(() => ({}));
      const errMsg = errData?.error?.message || `상태 코드: ${response.status}`;
      lastError = new Error(`[${modelName}] ${errMsg}`);

      if (response.status === 429 || response.status === 503 || response.status === 404) {
        continue;
      } else {
        throw lastError;
      }
    }

    throw lastError || new Error('모든 모델의 일일 할당량이 초과되었습니다. 잠시 후 다시 시도해 주세요.');
  };

  const generateApproval = async () => {
    if (!settings.apiKey.trim()) {
      setError('먼저 우측 상단 [설정]에서 Gemini API 키를 입력해 주세요.');
      setShowSettings(true);
      return;
    }
    if (files.length === 0 && !memo.trim()) {
      setError('견적서·입금증·공문 등의 파일을 첨부하거나 작성할 내역을 입력해 주세요.');
      return;
    }

    setLoading(true);
    setError('');
    setLoadingModel(MODEL_FALLBACK_LIST[0]);

    try {
      const parts = [];
      for (const f of files) {
        const lower = (f.name || '').toLowerCase();
        if (lower.endsWith('.hwpx')) {
          const hwpxText = await extractTextFromHwpx(f);
          parts.push({
            text: `[첨부 한글파일(.hwpx): ${f.name}]\n${hwpxText}\n[첨부 한글파일 끝]`
          });
        } else {
          const encoded = await fileToBase64(f);
          parts.push({
            inlineData: {
              mimeType: encoded.mimeType,
              data: encoded.data,
            },
          });
        }
      }

      const selectedTypeObj = DOC_TYPES.find((t) => t.id === docType);
      const userPrompt = `
[기관 및 기본 계좌 설정]
- 소속 부서: ${settings.deptName}
- 문서번호 접두사: ${settings.docPrefix}
- 기관명(예금주): ${settings.institutionName}
- 기본 사업비 출금/입금 계좌: ${settings.defaultProjectAccount} (단, 첨부된 입금증이나 공문에 별도 전용 계좌가 명시되어 있으면 반드시 문서의 계좌를 우선 적용할 것)
- 교비 대체 입금계좌(임차비 협조문용): ${settings.defaultTuitionAccount}

[사용자 요청 옵션]
- 선택된 문서 유형: ${selectedTypeObj ? selectedTypeObj.label : '자동 판별'} (${docType})
- 선지출 여부: ${isAdvance ? '예 ((국고-선지출) 양식 적용 - 출금계좌/지출계좌/통장번호 항목을 본문에 절대 작성하지 말고 완전히 생략할 것)' : '아니오 (일반 [국고] 양식 적용)'}
- 추가 요청사항 / 집행 내역 메모 (★최우선 반영): ${memo.trim() || '없음 (첨부된 문서를 기준으로 전체 작성)'}

[필수 준수 사항]
1. 관련 공문 파일이 첨부되지 않았더라도 Type A~F 품의서 본문 맨 위의 "1. 관련: ..." 줄은 절대 생략하지 말고, 반드시 "1. 관련: ${settings.docPrefix}0000(2026.00.00.) \\"관련 공문명\\""으로 표시하고 기존 본문은 "2. "로 시작할 것.
2. 사용자가 추가 메모에 제목 명칭 변경(예: 행사실비보상금 → 기타운영비(다과비))이나 특정 금액을 직접 지정한 경우, 기본 템플릿이나 첨부서류 금액보다 **추가 메모의 지시를 무조건 최우선**으로 반영할 것.
3. 추가 메모에 적힌 금액의 **각 자릿수를 절대 바꾸거나 임의로 재조합하지 말고(예: 930 → 390 전치 금지), 적힌 숫자 그대로 한 글자씩 정확하게 복사**하여 amount 필드, 본문, 확인 필요 항목, 증빙 대조 요약에 모두 동일하게 반영할 것.
4. detectedType, warnings, summary에 오타(예: 행사실비보상금을 행하실비보상금으로 오기)를 내지 말 것.

위 첨부 문서들과 설정값을 바탕으로 포털 입력용 품의서(또는 협조문)를 정확하게 작성해 주세요.
`;
      parts.push({ text: userPrompt });

      const { parsedResult, usedModel } = await callGeminiWithFallback(parts);
      setResult({ ...parsedResult, usedModel });
      setMemo('');
      setFiles([]);
      setRefineText('');
    } catch (err) {
      setError(`작성 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setLoading(false);
      setLoadingModel('');
    }
  };

  const refineApproval = async () => {
    if (!result || !refineText.trim()) return;
    if (!settings.apiKey.trim()) {
      setError('먼저 우측 상단 [설정]에서 Gemini API 키를 입력해 주세요.');
      setShowSettings(true);
      return;
    }

    setRefining(true);
    setError('');
    setLoadingModel(MODEL_FALLBACK_LIST[0]);

    try {
      const refinePrompt = `
[현재 작성된 품의서 JSON]
${JSON.stringify({
  detectedType: result.detectedType,
  isCooperationMemo: result.isCooperationMemo,
  recipient: result.recipient || '',
  title: result.title,
  amount: result.amount,
  amountLabel: result.amountLabel,
  body: result.body,
  summary: result.summary,
  warnings: result.warnings
}, null, 2)}

[사용자의 실시간 수정 요청 (★최우선 반영)]
${refineText.trim()}

[수정 규칙]
1. 사용자의 수정 요청사항만 정확히 반영하고, 수정 요청이 없는 기존 항목과 양식(들여쓰기, 붙임 등)은 그대로 유지할 것.
2. 사용자가 숫자를 지정하면 자릿수를 절대 바꾸지 말고 적힌 그대로 amount, 본문, summary, warnings에 동일하게 반영할 것.
3. 항목명 오타(예: 행사실비보상금을 행하실비보상금으로 오기)가 있다면 즉시 올바르게 고칠 것.
4. 수정이 반영된 전체 결과를 동일한 JSON 스키마로 반환할 것.
`;
      const { parsedResult, usedModel } = await callGeminiWithFallback([{ text: refinePrompt }]);
      setResult({ ...parsedResult, usedModel });
      setRefineText('');
    } catch (err) {
      setError(`수정 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setRefining(false);
      setLoadingModel('');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col font-sans selection:bg-[#0071E3]/20 selection:text-[#0071E3]">
      {/* Apple-style Translucent Glass Header */}
      <header className="bg-white/80 backdrop-blur-xl border-b border-black/[0.06] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/mju-logo.png"
              alt="명지대학교"
              className="w-10 h-10 object-contain rounded-full bg-white p-0.5 border border-black/[0.06] shadow-xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[17px] font-semibold tracking-tight text-[#1D1D1F]">
                  결의서 깎는 노인
                </h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.05] text-[#6E6E73]">
                  v3.12
                </span>
              </div>
              <p className="text-[11px] text-[#86868B]">
                명지대학교 인문미래교육원 · 포털 품의서 및 협조문 자동 작성
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setResult(SAMPLE_RESULT)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] rounded-full transition"
            >
              샘플 보기
            </button>
            <button
              onClick={() => setShowHelp(true)}
              className="inline-flex items-center justify-center w-8 h-8 text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] rounded-full transition"
              title="사용법"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition ${
                !settings.apiKey
                  ? 'bg-[#0071E3] text-white hover:bg-[#0077ED]'
                  : 'bg-white border border-black/[0.08] text-[#1D1D1F] hover:bg-black/[0.03] shadow-xs'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              설정
            </button>
          </div>
        </div>
      </header>

      {/* Campus Hero Banner */}
      <div className="max-w-7xl w-full mx-auto px-5 sm:px-6 pt-5">
        <div className="relative h-36 sm:h-44 rounded-3xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.06)] border border-black/[0.05]">
          <img
            src="/mju-campus.jpg"
            alt="명지대학교 캠퍼스 전경"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#002855]/85 via-[#002855]/55 to-transparent flex items-center px-7 sm:px-10">
            <div className="max-w-xl text-white">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md">
                  <ShieldCheck className="w-3 h-3" />
                  gemini-2.5-flash 우선 적용
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md">
                  <FileText className="w-3 h-3" />
                  PDF · 이미지 · HWPX 지원
                </span>
              </div>
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight">
                인문미래교육원 행정 포털 품의서 작성
              </h2>
              <p className="text-xs sm:text-[13px] text-white/85 mt-1">
                견적서·입금증·공문을 올려주시면 명지대학교 표준 양식에 맞춰 즉시 생성합니다.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* File Upload Card */}
          <section className="bg-white rounded-3xl border border-black/[0.05] p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[14px] font-semibold text-[#1D1D1F]">
                1. 증빙서류 첨부
              </h2>
              {files.length > 0 && (
                <button
                  onClick={() => setFiles([])}
                  className="text-xs font-medium text-[#86868B] hover:text-rose-500 transition"
                >
                  모두 지우기
                </button>
              )}
            </div>

            <div
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition group ${
                isDragging
                  ? 'border-[#0071E3] bg-[#0071E3]/[0.08] scale-[1.01] shadow-sm'
                  : 'border-black/15 hover:border-[#0071E3] hover:bg-[#0071E3]/[0.03]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="application/pdf,image/*,.hwpx"
                onChange={handleFileChange}
                className="hidden"
              />
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 transition ${
                  isDragging
                    ? 'bg-[#0071E3] text-white scale-110'
                    : 'bg-[#F5F5F7] text-[#0071E3] group-hover:scale-105'
                }`}
              >
                <Upload className="w-4 h-4" />
              </div>
              <p className="text-[13px] font-medium text-[#1D1D1F]">
                {isDragging
                  ? '여기에 파일을 놓으면 바로 첨부됩니다!'
                  : '파일을 끌어다 놓거나 클릭해 선택하세요'}
              </p>
              <p className="text-[11px] text-[#86868B] mt-1">
                예산서 · 견적서 · 입금증 · 공문 (PDF, JPG, PNG, HWPX)
              </p>
            </div>

            {files.length > 0 && (
              <ul className="mt-4 space-y-2">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between bg-[#F5F5F7] rounded-xl px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCheck className="w-4 h-4 text-[#34C759] shrink-0" />
                      <span className="truncate font-medium text-[#1D1D1F]">{file.name}</span>
                      <span className="text-[#86868B] shrink-0">
                        {(file.size / 1024).toFixed(0)}KB
                      </span>
                    </div>
                    <button
                      onClick={() => removeFile(idx)}
                      className="text-[#86868B] hover:text-rose-500 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Options Card */}
          <section className="bg-white rounded-3xl border border-black/[0.05] p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-5">
            <h2 className="text-[14px] font-semibold text-[#1D1D1F]">
              2. 유형 및 옵션
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                품의서 / 협조문 종류
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3.5 py-2.5 text-[13px] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] focus:outline-none transition"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#86868B] mt-1.5">
                {DOC_TYPES.find((t) => t.id === docType)?.desc}
              </p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-black/[0.05]">
              <div>
                <span className="text-[13px] font-medium text-[#1D1D1F] block">국고 선지출</span>
                <span className="text-[11px] text-[#86868B]">
                  (국고-선지출) 양식 적용 · 통장번호 자동 생략
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAdvance}
                  onChange={(e) => setIsAdvance(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[#E5E5EA] rounded-full peer peer-checked:bg-[#34C759] transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-sm after:transition-all peer-checked:after:translate-x-5"></div>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6E6E73] mb-1.5">
                추가 메모 (선택)
              </label>
              <textarea
                rows={3}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3.5 py-2.5 text-[13px] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] focus:outline-none transition"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200/70 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={generateApproval}
              disabled={loading || refining}
              className="w-full py-3 px-4 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-40 text-white font-medium text-[14px] shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  작성하는 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  품의서 생성하기
                </>
              )}
            </button>
          </section>

          <div className="px-4 py-2 text-[11px] text-[#86868B] flex items-center justify-between">
            <div className="flex items-center gap-1.5 truncate">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                기준 부서: <strong className="font-medium text-[#6E6E73]">{settings.deptName}</strong>
              </span>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="text-[#0071E3] font-medium hover:underline shrink-0 ml-2"
            >
              변경
            </button>
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {loading ? (
            <div className="bg-white rounded-3xl border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex-1 min-h-[460px] flex flex-col items-center justify-center p-10 text-center">
              <img
                src="/mju-maru.jpg"
                alt="마루"
                className="w-28 h-28 object-contain rounded-full bg-[#F5F5F7] p-2 border border-black/[0.06] animate-bounce mb-4"
              />
              <h3 className="text-[16px] font-semibold text-[#1D1D1F]">
                마루가 증빙서류를 분석하고 있어요...
              </h3>
              <p className="text-[13px] text-[#86868B] mt-1.5">
                금액, 문서번호, 계좌, 표준 붙임 문구를 꼼꼼히 확인 중입니다.
              </p>
              {loadingModel && (
                <span className="mt-3 text-[11px] px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73]">
                  현재 모델: {loadingModel}
                </span>
              )}
            </div>
          ) : !result ? (
            <div className="bg-white rounded-3xl border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex-1 min-h-[460px] flex flex-col items-center justify-center p-10 text-center">
              <img
                src="/mju-maru.jpg"
                alt="명지대학교 마스코트 마루"
                className="w-32 h-32 object-contain rounded-full bg-[#F5F5F7] p-2 border border-black/[0.05] shadow-xs mb-5"
              />
              <h3 className="text-[17px] font-semibold text-[#1D1D1F]">
                작성된 품의서가 여기에 표시됩니다
              </h3>
              <p className="text-[13px] text-[#86868B] max-w-sm mt-2 leading-relaxed">
                서류를 첨부하고 생성하기를 누르면 포털에 바로 붙여넣을 수 있도록
                제목, 금액, 본문을 깔끔하게 분리해 드립니다.
              </p>
              <button
                onClick={() => setResult(SAMPLE_RESULT)}
                className="mt-6 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-medium transition"
              >
                샘플 결과 미리보기
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-black/[0.05] px-5 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-[#1D1D1F] text-white text-xs font-medium">
                    {result.detectedType}
                  </span>
                  {result.usedModel && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-[11px] font-medium">
                      {result.usedModel}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setResult(null)}
                  className="text-xs text-[#86868B] hover:text-[#1D1D1F] transition shrink-0"
                >
                  초기화
                </button>
              </div>

              {result.isCooperationMemo && result.recipient && (
                <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#6E6E73]">수신자</span>
                    <button
                      onClick={() => copyText(result.recipient, 'recipient')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-medium transition"
                    >
                      {copiedField === 'recipient' ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedField === 'recipient' ? '복사됨' : '복사'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={result.recipient}
                    onChange={(e) => setResult({ ...result, recipient: e.target.value })}
                    className="w-full bg-[#F5F5F7] rounded-2xl px-4 py-3 text-[13px] font-mono text-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 focus:outline-none transition"
                  />
                </div>
              )}

              <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#6E6E73]">1. 제목</span>
                  <button
                    onClick={() => copyText(result.title, 'title')}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-medium transition"
                  >
                    {copiedField === 'title' ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'title' ? '복사됨' : '제목 복사'}
                  </button>
                </div>
                <input
                  type="text"
                  value={result.title}
                  onChange={(e) => setResult({ ...result, title: e.target.value })}
                  className="w-full bg-[#F5F5F7] rounded-2xl px-4 py-3 text-[13px] font-mono text-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 focus:outline-none transition"
                />
              </div>

              {!result.isCooperationMemo && (
                <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#6E6E73]">
                      2. {result.amountLabel || '요청금액 / 지출금액'}
                    </span>
                    <button
                      onClick={() => copyText(result.amount, 'amount')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-medium transition"
                    >
                      {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedField === 'amount' ? '복사됨' : '금액 복사'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={result.amount}
                    onChange={(e) => setResult({ ...result, amount: e.target.value })}
                    className="w-full bg-[#F5F5F7] rounded-2xl px-4 py-3 text-[14px] font-mono font-semibold text-[#0071E3] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 focus:outline-none transition"
                  />
                </div>
              )}

              <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#6E6E73]">3. 품의내역 (본문)</span>
                  <button
                    onClick={() => copyText(result.body, 'body')}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium transition"
                  >
                    {copiedField === 'body' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'body' ? '복사 완료' : '본문 전체 복사'}
                  </button>
                </div>
                <textarea
                  value={result.body}
                  onChange={(e) => setResult({ ...result, body: e.target.value })}
                  rows={12}
                  className="w-full bg-[#F5F5F7] rounded-2xl p-4 text-[13px] font-mono text-[#1D1D1F] leading-relaxed focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 focus:outline-none transition"
                />
              </div>

              {/* Chat-like Real-time Refine Box */}
              <div className="bg-white rounded-3xl border border-[#0071E3]/20 p-4 shadow-[0_2px_12px_rgba(0,113,227,0.06)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#0071E3] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    실시간 수정 요청 (채팅으로 다시 뽑기)
                  </span>
                  {refining && loadingModel && (
                    <span className="text-[11px] text-[#86868B]">{loadingModel} 수정 중...</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !refining) {
                        e.preventDefault();
                        refineApproval();
                      }
                    }}
                    placeholder="예: 1. 관련 항목 넣어줘 / 금액 561,930원으로 고쳐줘 / 오타 수정해줘"
                    disabled={refining}
                    className="flex-1 bg-[#F5F5F7] rounded-full px-4 py-2.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 focus:outline-none transition disabled:opacity-60"
                  />
                  <button
                    onClick={refineApproval}
                    disabled={refining || !refineText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-40 text-white text-xs font-medium transition shrink-0 cursor-pointer"
                  >
                    {refining ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    {refining ? '수정 중' : '수정 반영'}
                  </button>
                </div>
              </div>

              {result.warnings && result.warnings.length > 0 && (
                <div className="bg-amber-50/80 border border-amber-200/70 rounded-2xl p-4">
                  <h4 className="text-xs font-semibold text-amber-900 flex items-center gap-1.5 mb-2">
                    <AlertCircle className="w-4 h-4" />
                    확인 필요 항목
                  </h4>
                  <ul className="space-y-1 text-xs text-amber-900 list-disc list-inside">
                    {result.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.summary && result.summary.length > 0 && (
                <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <h4 className="text-xs font-semibold text-[#6E6E73] flex items-center gap-1.5 mb-2.5">
                    <Info className="w-4 h-4 text-[#0071E3]" />
                    증빙 대조 요약
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#6E6E73]">
                    {result.summary.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <ChevronRight className="w-3.5 h-3.5 text-[#86868B] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Quick Reference Card for Attachments */}
          <div className="bg-white rounded-3xl border border-black/[0.05] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <h4 className="text-xs font-semibold text-[#1D1D1F] mb-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#0071E3]" />
              유형별 자동 반영 붙임 서류 기준
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11px]">
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">일반 지출 (A~E)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  1. 관련문서 1부<br />2. 지출증빙서류 각 1부. 끝.
                </div>
              </div>
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">학생지도비 · 행사비 (H·I)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  H: 명세서 + 증빙 서류<br />I: 지출 증빙 서류 각 1부.
                </div>
              </div>
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">교강사 · 월별 회의비 (J·L)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  1. 회의비 지출명세서 1부.<br />2. 지출 증빙 서류 각 1부.
                </div>
              </div>
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">일반 회의경비 (K)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  1. 관련 문서 / 2. 회의록<br />3. 지출 증빙 자료 1부.
                </div>
              </div>
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">실험실습비 (M)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  일반: 명세서 + 증빙 서류<br />물품 구매: 증빙 + 검수내역서
                </div>
              </div>
              <div className="bg-[#F5F5F7] rounded-2xl p-3">
                <div className="font-semibold text-[#1D1D1F] mb-1">특별과정 운영경비 (N)</div>
                <div className="text-[#6E6E73] leading-relaxed">
                  1. 관련 문서 / 2. 결산서<br />3. 수강생 명단 / 4. 증빙 자료
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-black/[0.06] space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#1D1D1F]">부서 및 API 설정</h3>
              <button onClick={() => setShowSettings(false)} className="text-[#86868B] hover:text-[#1D1D1F]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-[#1D1D1F] flex items-center gap-1.5 mb-1">
                  <Key className="w-3.5 h-3.5 text-[#0071E3]" />
                  Gemini API 키
                </label>
                <input
                  type="password"
                  value={settings.apiKey}
                  onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#0071E3] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#6E6E73] block mb-1">소속 부서명</label>
                  <input
                    type="text"
                    value={settings.deptName}
                    onChange={(e) => setSettings({ ...settings, deptName: e.target.value })}
                    className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#6E6E73] block mb-1">문서번호 접두사</label>
                  <input
                    type="text"
                    value={settings.docPrefix}
                    onChange={(e) => setSettings({ ...settings, docPrefix: e.target.value })}
                    className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-[#6E6E73] flex items-center gap-1.5 mb-1">
                  <CreditCard className="w-3.5 h-3.5" />
                  기본 사업비 계좌
                </label>
                <input
                  type="text"
                  value={settings.defaultProjectAccount}
                  onChange={(e) => setSettings({ ...settings, defaultProjectAccount: e.target.value })}
                  className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="font-medium text-[#6E6E73] block mb-1">교비 대체 입금계좌</label>
                <input
                  type="text"
                  value={settings.defaultTuitionAccount}
                  onChange={(e) => setSettings({ ...settings, defaultTuitionAccount: e.target.value })}
                  className="w-full rounded-xl border border-black/10 bg-[#F5F5F7] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setSettings({ ...DEFAULT_SETTINGS, apiKey: settings.apiKey })}
                className="text-xs text-[#86868B] hover:text-[#1D1D1F]"
              >
                기본값 복원
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-5 py-2 rounded-full bg-[#0071E3] text-white text-xs font-medium hover:bg-[#0077ED]"
              >
                완료
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#1D1D1F]">사용 안내</h3>
              <button onClick={() => setShowHelp(false)} className="text-[#86868B] hover:text-[#1D1D1F]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-[#6E6E73] list-decimal list-inside leading-relaxed">
              <li>우측 상단 <strong>설정</strong>에서 Gemini API 키를 최초 1회 등록합니다.</li>
              <li><strong>PDF, 이미지, 한글(.hwpx)</strong> 파일을 첨부하고 생성하면 증빙서류와 추가 메모가 자동 초기화되며 결과만 깔끔하게 남습니다.</li>
              <li><strong>실시간 수정 요청:</strong> 결과 화면 아래 입력창에 말로 수정 사항을 적고 엔터를 누르면 기존 양식을 유지한 채 즉시 다시 작성합니다.</li>
              <li><strong>자동 모델 전환:</strong> <code>2.5-flash</code> → <code>3-flash-preview</code> → <code>2.5-flash-lite</code> 순으로 자동 전환됩니다.</li>
            </ol>
            <div className="text-right pt-2">
              <button
                onClick={() => setShowHelp(false)}
                className="px-5 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-medium"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
