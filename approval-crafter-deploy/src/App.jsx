import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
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
  FolderOpen,
  ChevronRight,
  RefreshCw,
  Info,
  HelpCircle,
  X
} from 'lucide-react';

const DEFAULT_SETTINGS = {
  apiKey: '',
  deptName: '인문미래교육원',
  docPrefix: '인문미래교육원교학팀-',
  institutionName: '명지대학교',
  defaultProjectAccount: '하나은행 521-910006-23104 명지대학교',
  defaultTuitionAccount: '하나은행 842-910002-08504 명지대학교',
};

const DOC_TYPES = [
  { id: 'auto', label: '자동 판별 (추천)', desc: '첨부 서류를 분석해 유형을 자동으로 결정합니다.' },
  { id: 'typeF', label: '사업비 입금처리 (수입)', desc: '[국고] 사업비 입금 품의서 (관련 공문·입금일·계좌 분리·붙임 포함)' },
  { id: 'typeA', label: '인건비 지급 (강사료·보조인건비)', desc: '[국고] 또는 (국고-선지출) 인건비 지급 품의서' },
  { id: 'typeB', label: '행사실비보상금 (식비·다과비)', desc: '단가 산출식·계좌 생략, 참여인원·금액 중심 간결 양식' },
  { id: 'typeC', label: '홍보제작비 · 행사운영비', desc: '단가*수량=금액 산출식 및 출금계좌 포함 양식' },
  { id: 'typeD', label: '운영물품비 · 인쇄비', desc: '다중 품목 산출 내역 또는 수료증/교재 인쇄비 양식' },
  { id: 'typeE', label: '수수료 (디지털배지 등)', desc: '[국고] 수수료(세부명) 지출 및 출금계좌 양식' },
  { id: 'typeG', label: '임차비 대체 처리 협조문', desc: '그룹웨어 전자결재 협조문 (수신: 사무지원처장(회계팀장))' },
];

const SYSTEM_INSTRUCTION = `당신은 대학(인문미래교육원 등) 행정 포털 지출결의서/품의서/입금처리 및 전자결재 협조문을 작성하는 전문 행정 비서 '결의서 깎는 노인'입니다.
사용자가 첨부한 견적서, 예산 내역서, 입금증(계좌거래내역조회서), 내부결재 공문(PDF/이미지)과 추가 메모를 철저히 분석하여 기관 표준 양식에 100% 일치하는 결과를 JSON으로 반환하세요.

[핵심 작성 규칙]
1. 문서 유형별 접두어 및 양식 구분:
- 일반 국고 지출 및 사업비 입금(수입): [국고]
- 국고 선지출(기관 먼저 집행 후 정산): (국고-선지출)
- 임차비/강의실 사용료 대체 처리: 그룹웨어 전자결재 '협조문' (수신자: 사무지원처장(회계팀장))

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
{사업명} 인건비를 다음과 같이 지급하고자 합니다.
  가. 사 업 명: {세부사업명}
  나. 신청금액: {금액}원
  다. 지출내역
    (1) 강사료: {금액}원
    (2) 교육과정 보조 인건비: {금액}원
  라. 지출계좌: {계좌번호 및 예금주} (선지출 시 생략 가능)

[Type B: 행사실비보상금 (식비, 다과비)]
- 제목 (일반): [국고]{연도}년 {사업약칭} 행사실비보상금 ({차수})지출
- 제목 (선지출): (국고-선지출) {연도}년 {사업명}-{세부항목}({차수}) 지출
- 본문 (단가 산출식·계좌 생략):
{사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
  가. 사 업 명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: 행사실비보상금(식비) 또는 행사실비보상금(다과비) 또는 다과비
  마. 지출금액: {금액}원

[Type C: 홍보제작비 · 행사운영비]
- 제목 (일반): [국고]{연도}년 {사업약칭} {세부항목} 지출
- 제목 (선지출): (국고-선지출) {연도}년 {사업명}-{세부항목}({차수}) 지출
- 본문 (일반):
{사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
  가. 사업명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: {세부항목}
  마. 지출금액: {금액}원
    1) {품목명}: {단가}원*{수량}={금액}원
  바. 출금계좌: {계좌번호 및 예금주}

[Type D: 운영물품비 · 인쇄비]
- 제목 (일반): [국고]{연도}년 {사업약칭} {세부항목} ({차수})지출
- 제목 (선지출): (국고-선지출){연도}년 {사업명} {세부항목} 지출
- 본문:
{사업명} {세부항목}을(를) 아래와 같이 지출하고자 합니다.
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
{사업명} 수수료를 아래와 같이 지출하고자 합니다.
  가. 사업명: {세부사업명}
  나. 사업비: {총사업비}원(전액국고)
  다. 참여인원: {인원}명
  라. 지출내용: 수수료({세부명})
  마. 지출금액: {금액}원
  바. 출금계좌: {계좌번호 및 예금주}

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

3. 들여쓰기 규칙:
- 가.~바. 줄 앞에는 반드시 공백 2칸("  가. ")을 넣으세요.
- (1), 1) 등 하위 줄 앞에는 반드시 공백 4칸("    1) ")을 넣으세요.
- JSON 형식으로만 응답하세요.`;

const SAMPLE_RESULT = {
  detectedType: '사업비 입금처리 (수입)',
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');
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
    const valid = newFiles.filter(
      (f) => f.type === 'application/pdf' || f.type.startsWith('image/')
    );
    if (valid.length < newFiles.length) {
      setError('PDF 또는 이미지(JPG, PNG) 파일만 첨부할 수 있습니다.');
    } else {
      setError('');
    }
    setFiles((prev) => [...prev, ...valid]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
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

  const generateApproval = async () => {
    if (!settings.apiKey.trim()) {
      setError('먼저 우측 상단 [부서·API 설정]에서 Gemini API 키를 입력해 주세요.');
      setShowSettings(true);
      return;
    }
    if (files.length === 0 && !memo.trim()) {
      setError('견적서·입금증·공문 등의 파일을 첨부하거나 작성할 내역을 입력해 주세요.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const parts = [];
      for (const f of files) {
        const encoded = await fileToBase64(f);
        parts.push({
          inlineData: {
            mimeType: encoded.mimeType,
            data: encoded.data,
          },
        });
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
- 추가 요청사항 / 집행 내역 메모: ${memo.trim() || '없음 (첨부된 문서를 기준으로 전체 작성)'}

위 첨부 문서들과 설정값을 바탕으로 포털 입력용 품의서(또는 협조문)를 정확하게 작성해 주세요.
`;
      parts.push({ text: userPrompt });

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${settings.apiKey.trim()}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            contents: [{ role: 'user', parts }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  detectedType: { type: 'STRING', description: '판별된 결의서/문서 유형명' },
                  isCooperationMemo: { type: 'BOOLEAN', description: '그룹웨어 협조문(Type G) 여부' },
                  recipient: { type: 'STRING', description: '협조문일 경우 수신자 (예: 사무지원처장(회계팀장)), 일반 품의서는 빈 문자열' },
                  title: { type: 'STRING', description: '포털 제목 또는 협조문 제목' },
                  amount: { type: 'STRING', description: '요청금액/지출금액/입금금액 (숫자와 콤마만, 예: 9,504,000)' },
                  amountLabel: { type: 'STRING', description: '금액 칸 라벨 (예: 요청금액 / 입금금액, 지출금액, 신청금액)' },
                  body: { type: 'STRING', description: '들여쓰기와 붙임이 포함된 품의내역 본문 전체' },
                  summary: {
                    type: 'ARRAY',
                    items: { type: 'STRING' },
                    description: '문서에서 추출·대조한 핵심 근거 및 예산 검증 요약 리스트'
                  },
                  warnings: {
                    type: 'ARRAY',
                    items: { type: 'STRING' },
                    description: '첨부 서류에 누락되어 사용자가 직접 채워야 할 항목 안내'
                  }
                },
                required: ['detectedType', 'isCooperationMemo', 'title', 'amount', 'amountLabel', 'body', 'summary', 'warnings']
              }
            }
          }),
        }
      );

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `API 호출 실패 (상태 코드: ${response.status})`);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('응답 데이터를 해석할 수 없습니다.');

      const parsed = JSON.parse(rawText);
      setResult(parsed);
    } catch (err) {
      setError(`작성 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">결의서 깎는 노인</h1>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                  v3.1 표준양식
                </span>
              </div>
              <p className="text-xs text-slate-500">예산서 · 견적서 · 입금증 · 공문 첨부 기반 포털 품의서 자동 작성</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setResult(SAMPLE_RESULT)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              title="파주시 일생일대 프로젝트 입금처리 예시 미리보기"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              샘플 미리보기
            </button>
            <button
              onClick={() => setShowHelp(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">사용법</span>
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition ${
                !settings.apiKey
                  ? 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Settings className="w-4 h-4 text-slate-500" />
              부서·API 설정
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel: Inputs */}
        <div className="lg:col-span-5 space-y-5">
          {/* Step 1: File Upload */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center">1</span>
                증빙서류 첨부 (다중 선택 가능)
              </h2>
              {files.length > 0 && (
                <button
                  onClick={() => setFiles([])}
                  className="text-xs text-slate-400 hover:text-rose-500 transition"
                >
                  전체 삭제
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30 rounded-xl p-6 text-center cursor-pointer transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="application/pdf,image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                클릭하거나 파일을 이곳에 끌어다 놓으세요
              </p>
              <p className="text-xs text-slate-400 mt-1">
                예산편성표, 견적서, 입금증, 내부결재 공문, 영수증 (PDF / JPG / PNG)
              </p>
            </div>

            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate font-medium text-slate-700">{file.name}</span>
                      <span className="text-slate-400 shrink-0">
                        ({(file.size / 1024).toFixed(0)}KB)
                      </span>
                    </div>
                    <button
                      onClick={() => removeFile(idx)}
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Step 2: Type & Options */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center">2</span>
              결의서 유형 및 옵션 선택
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                품의서 / 협조문 종류
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1.5">
                {DOC_TYPES.find((t) => t.id === docType)?.desc}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
              <div>
                <span className="text-xs font-semibold text-slate-700 block">국고 선지출 여부</span>
                <span className="text-[11px] text-slate-400">체크 시 제목이 (국고-선지출) 양식으로 변경됩니다</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAdvance}
                  onChange={(e) => setIsAdvance(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                추가 메모 / 집행 상세 내역 (선택)
              </label>
              <textarea
                rows={3}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="예: 1차 강사료 300,000원 및 보조인건비 100,000원 지급 / 또는 입금증 기준으로 수입 품의서 작성해줘"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={generateApproval}
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  서류 분석 및 품의서 작성 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  포털 품의서 생성하기
                </>
              )}
            </button>
          </section>

          {/* Active Department Info Badge */}
          <div className="bg-slate-100 rounded-xl px-4 py-3 text-xs text-slate-600 flex items-center justify-between">
            <div className="flex items-center gap-2 truncate">
              <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">
                기준 부서: <strong>{settings.deptName}</strong> ({settings.docPrefix}0000)
              </span>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="text-indigo-600 font-semibold hover:underline shrink-0 ml-2"
            >
              변경
            </button>
          </div>
        </div>

        {/* Right Panel: Output */}
        <div className="lg:col-span-7">
          {!result ? (
            <div className="bg-white rounded-2xl border border-slate-200 h-full min-h-[520px] flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
                <FolderOpen className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-slate-800">작성된 품의서가 여기에 표시됩니다</h3>
              <p className="text-xs text-slate-500 max-w-md mt-2 leading-relaxed">
                왼쪽에서 <strong>견적서·입금증·내부결재 공문</strong> 등을 첨부하고 생성 버튼을 누르면,
                포털 입력 화면에 바로 복사·붙여넣기 할 수 있도록 <strong>제목 / 금액 / 본문(들여쓰기 및 붙임 포함)</strong>을 분리해 드립니다.
              </p>
              <button
                onClick={() => setResult(SAMPLE_RESULT)}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                수입 품의서 완성 샘플 먼저 보기
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Result Header */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                    {result.detectedType}
                  </span>
                  <span className="text-xs text-slate-500">
                    각 항목 우측의 복사 버튼을 눌러 포털에 붙여넣으세요
                  </span>
                </div>
                <button
                  onClick={() => setResult(null)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  초기화
                </button>
              </div>

              {/* Recipient (Only for Type G Cooperation Memo) */}
              {result.isCooperationMemo && result.recipient && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700">1. 수신자 (그룹웨어 협조문)</span>
                    <button
                      onClick={() => copyText(result.recipient, 'recipient')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition"
                    >
                      {copiedField === 'recipient' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedField === 'recipient' ? '복사됨' : '복사'}
                    </button>
                  </div>
                  <pre className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-800 whitespace-pre-wrap">
                    {result.recipient}
                  </pre>
                </div>
              )}

              {/* Title */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">
                    {result.isCooperationMemo ? '2. 제목' : '1. 제목'}
                  </span>
                  <button
                    onClick={() => copyText(result.title, 'title')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition"
                  >
                    {copiedField === 'title' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'title' ? '복사됨' : '제목 복사'}
                  </button>
                </div>
                <pre className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 whitespace-pre-wrap">
                  {result.title}
                </pre>
              </div>

              {/* Amount (Only for Portal Forms A-F) */}
              {!result.isCooperationMemo && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700">
                      2. {result.amountLabel || '요청금액 / 지출금액'}
                    </span>
                    <button
                      onClick={() => copyText(result.amount, 'amount')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition"
                    >
                      {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedField === 'amount' ? '복사됨' : '금액 복사'}
                    </button>
                  </div>
                  <pre className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-indigo-700 whitespace-pre-wrap">
                    {result.amount}
                  </pre>
                </div>
              )}

              {/* Body */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">
                    {result.isCooperationMemo ? '3. 기안 본문' : '3. 품의내역 (본문)'}
                  </span>
                  <button
                    onClick={() => copyText(result.body, 'body')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition shadow-sm"
                  >
                    {copiedField === 'body' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'body' ? '본문 복사 완료!' : '본문 전체 복사'}
                  </button>
                </div>
                <textarea
                  value={result.body}
                  onChange={(e) => setResult({ ...result, body: e.target.value })}
                  rows={12}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-mono text-slate-900 leading-relaxed focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  * 본문 영역은 직접 클릭해 수정한 뒤 복사할 수 있습니다. (공백 2칸·4칸 들여쓰기 유지)
                </p>
              </div>

              {/* Warnings if any */}
              {result.warnings && result.warnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                  <h4 className="text-xs font-bold text-amber-800 flex items-center gap-1.5 mb-2">
                    <AlertCircle className="w-4 h-4" />
                    입력 전 확인이 필요한 항목
                  </h4>
                  <ul className="space-y-1 text-xs text-amber-900 list-disc list-inside">
                    {result.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Verification Summary */}
              {result.summary && result.summary.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2.5">
                    <Info className="w-4 h-4 text-indigo-600" />
                    증빙 대조 및 산출 근거 요약
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {result.summary.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <ChevronRight className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-600" />
                부서 및 API 키 설정
              </h3>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                  <Key className="w-3.5 h-3.5 text-indigo-600" />
                  Gemini API 키 (필수)
                </label>
                <input
                  type="password"
                  value={settings.apiKey}
                  onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p className="text-slate-400 mt-1">
                  Google AI Studio에서 발급받은 API 키를 입력하면 브라우저에만 안전하게 저장됩니다.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">소속 부서명</label>
                  <input
                    type="text"
                    value={settings.deptName}
                    onChange={(e) => setSettings({ ...settings, deptName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">문서번호 접두사</label>
                  <input
                    type="text"
                    value={settings.docPrefix}
                    onChange={(e) => setSettings({ ...settings, docPrefix: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                  기본 사업비 계좌 (문서에 별도 계좌 없을 시 사용)
                </label>
                <input
                  type="text"
                  value={settings.defaultProjectAccount}
                  onChange={(e) => setSettings({ ...settings, defaultProjectAccount: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  교비 대체 입금계좌 (임차비 협조문용)
                </label>
                <input
                  type="text"
                  value={settings.defaultTuitionAccount}
                  onChange={(e) => setSettings({ ...settings, defaultTuitionAccount: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                onClick={() => setSettings({ ...DEFAULT_SETTINGS, apiKey: settings.apiKey })}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                부서·계좌 기본값 복원
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
              >
                저장 후 닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">사용 안내</h3>
              <button onClick={() => setShowHelp(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                <strong>최초 1회 API 키 등록:</strong> 우측 상단 <strong>[부서·API 설정]</strong>에서 Gemini API 키를 입력합니다. (배포 시 환경변수 <code>VITE_GEMINI_API_KEY</code>를 설정하면 팀원들은 키 입력 없이 바로 사용 가능합니다.)
              </li>
              <li>
                <strong>관련 서류 일괄 첨부:</strong> 견적서, 입금증, 내부결재 공문 등을 한꺼번에 첨부하면 문서번호·입금일(요일)·전용계좌·금액을 자동으로 결합합니다.
              </li>
              <li>
                <strong>포털 붙여넣기:</strong> 생성된 <strong>1. 제목 / 2. 금액 / 3. 품의내역</strong>의 복사 버튼을 각각 눌러 대학 회계 포털에 붙여넣으세요.
              </li>
            </ol>
            <div className="text-right pt-2">
              <button
                onClick={() => setShowHelp(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold"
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
