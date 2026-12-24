import type { Language } from "./language";

type Template = {
  language: string;
  workspace: string;
  agent: string;
  guidance: string;
  multiple: string;
};

export const templates: Record<Language, Template> = {
  en: {
    language: "English",
    workspace: "Give the workspace a clear, distinctive name in English.",
    agent:
      "Give the current Agent conversation a clear, distinctive name in English.",
    guidance:
      "Use the main goal, the user's latest confirmed direction and completed work. Prefer a clear change of direction over a vague initial request. Name the action and specific object. Keep relevant product names, components and issue IDs. Ignore unaccepted suggestions. Avoid guesses and generic names.",
    multiple: "For multiple Tabs, summarize their common theme.",
  },
  "zh-CN": {
    language: "Simplified Chinese",
    workspace: "为工作区生成一个准确、易辨认的简体中文名称。",
    agent: "为当前 Agent 会话生成一个准确、易辨认的简体中文名称。",
    guidance:
      "根据主要目标、用户最新确认的方向和已完成的工作命名。后续明确的目标变更优先于最初的模糊请求。采用“操作 + 具体对象”的表达，保留必要的产品名、组件名或问题编号。不要把助手提出但用户未采纳的方案当作目标。不要编造，避免空泛名称。",
    multiple: "多个 Tab 时概括共同主题。",
  },
  "zh-TW": {
    language: "Traditional Chinese",
    workspace: "為工作區取一個準確、易辨識的繁體中文名稱。",
    agent: "為目前的 Agent 對話取一個準確、易辨識的繁體中文名稱。",
    guidance:
      "根據主要目標、使用者最近確認的方向及已完成的工作命名。若目標已明確變更，以新目標為準。寫出動作與具體對象，保留必要的產品名稱、元件名稱或議題編號。忽略使用者未採納的建議。不要杜撰，避免籠統的名稱。",
    multiple: "若有多個分頁，請概括共同主題。",
  },
  ja: {
    language: "Japanese",
    workspace: "ワークスペースに内容がすぐ分かる日本語の名前を付けてください。",
    agent:
      "現在の Agent との会話に内容がすぐ分かる日本語の名前を付けてください。",
    guidance:
      "主な目的、ユーザーが最後に確認した方針、完了した作業を基にします。当初の曖昧な依頼よりも、後から明示された変更を優先します。操作と具体的な対象を示し、必要な製品名、コンポーネント名、課題番号を残します。未採用の提案、推測、曖昧な名前は避けてください。",
    multiple: "タブが複数ある場合は共通のテーマをまとめてください。",
  },
  ko: {
    language: "Korean",
    workspace: "작업 공간에 내용을 쉽게 알아볼 수 있는 한국어 이름을 붙이세요.",
    agent:
      "현재 Agent 대화에 내용을 쉽게 알아볼 수 있는 한국어 이름을 붙이세요.",
    guidance:
      "주요 목표와 사용자가 마지막으로 확인한 방향, 완료한 작업을 반영하세요. 처음 요청이 모호하면 이후에 명확하게 변경한 목표를 우선하세요. 작업과 구체적인 대상을 명시하고 필요한 제품명, 구성 요소 이름, 이슈 번호를 유지하세요. 채택하지 않은 제안, 추측, 모호한 이름은 피하세요.",
    multiple: "탭이 여러 개라면 공통 주제를 요약하세요.",
  },
  de: {
    language: "German",
    workspace:
      "Gib dem Arbeitsbereich einen präzisen, gut erkennbaren deutschen Namen.",
    agent:
      "Gib dem aktuellen Agent-Chat einen präzisen, gut erkennbaren deutschen Namen.",
    guidance:
      "Berücksichtige das Hauptziel, die zuletzt bestätigte Richtung und die erledigte Arbeit. Spätere klare Änderungen haben Vorrang vor vagen ersten Wünschen. Nenne die Handlung und das konkrete Objekt. Behalte wichtige Produktnamen, Komponenten und Ticketnummern bei. Vermeide nicht angenommene Vorschläge, Vermutungen und allgemeine Namen.",
    multiple: "Fasse bei mehreren Tabs das gemeinsame Thema zusammen.",
  },
  fr: {
    language: "French",
    workspace:
      "Donne à l’espace de travail un nom précis et reconnaissable en français.",
    agent:
      "Donne à la conversation en cours avec l’Agent un nom précis et reconnaissable en français.",
    guidance:
      "Tiens compte de l’objectif principal, de la dernière orientation confirmée par l’utilisateur et du travail réalisé. Une modification explicite prime sur une demande initiale vague. Indique l’action et son objet précis. Conserve les noms de produits et de composants et les numéros de tickets utiles. Évite les suggestions non retenues, les suppositions et les noms vagues.",
    multiple: "S’il y a plusieurs onglets, résume leur thème commun.",
  },
  es: {
    language: "Spanish",
    workspace:
      "Dale al espacio de trabajo un nombre claro y reconocible en español.",
    agent:
      "Dale a la conversación actual con el Agente un nombre claro y reconocible en español.",
    guidance:
      "Usa el objetivo principal, el último rumbo confirmado por el usuario y el trabajo realizado. Prioriza los cambios explícitos sobre una petición inicial imprecisa. Indica la acción y su objeto concreto. Conserva los nombres de productos y componentes y los números de incidencias relevantes. Evita propuestas no aceptadas, suposiciones y nombres genéricos.",
    multiple: "Si hay varias pestañas, resume su tema común.",
  },
  "pt-BR": {
    language: "Brazilian Portuguese",
    workspace:
      "Dê ao espaço de trabalho um nome claro e fácil de identificar em português do Brasil.",
    agent:
      "Dê à conversa atual com o Agente um nome claro e fácil de identificar em português do Brasil.",
    guidance:
      "Considere o objetivo principal, a última orientação confirmada pelo usuário e o trabalho concluído. Dê prioridade a mudanças explícitas sobre um pedido inicial vago. Indique a ação e seu objeto específico. Mantenha nomes de produtos e componentes e números de chamados relevantes. Evite sugestões não aceitas, suposições e nomes genéricos.",
    multiple: "Se houver várias abas, resuma o tema em comum.",
  },
  ru: {
    language: "Russian",
    workspace:
      "Дай рабочей области точное и узнаваемое название на русском языке.",
    agent:
      "Дай текущему диалогу с агентом точное и узнаваемое название на русском языке.",
    guidance:
      "Учти главную цель, последнее подтверждённое пользователем направление и выполненную работу. Явное изменение цели важнее расплывчатого исходного запроса. Укажи действие и конкретный объект. Сохрани важные названия продуктов, компонентов и номера задач. Избегай непринятых предложений, догадок и общих названий.",
    multiple: "Если вкладок несколько, обобщи их общую тему.",
  },
};

export function defaultPrompt(
  language: Language,
  target: "workspace" | "agent",
) {
  const template = templates[language];
  return [
    template[target],
    template.guidance,
    ...(target === "workspace" ? [template.multiple] : []),
  ].join("\n");
}
