export type StudioAiWorkflowStep = { title: string; detail: string; state: "ready" | "active" | "required" | "next" };

export const studioAiWorkflowStepsByLocale: Record<"en" | "vi", StudioAiWorkflowStep[]> = {
  en: [
    { title: "Capture", detail: "Put facts, source documents, logs, and notes into NotebookLM or a focused Project before asking for judgment.", state: "ready" },
    { title: "Clarify", detail: "Use GPT to separate goal, assumptions, constraints, decision, and next action.", state: "active" },
    { title: "Challenge", detail: "Use Claude to review weak assumptions, architecture risk, edge cases, and communication clarity.", state: "required" },
    { title: "Execute and archive", detail: "Use Codex or Antigravity for bounded work, then save the prompt, artifact, verification, and lesson.", state: "next" }
  ],
  vi: [
    { title: "Thu thập nguồn", detail: "Đưa dữ kiện, tài liệu gốc, log và ghi chú vào NotebookLM hoặc một dự án riêng trước khi nhờ AI đưa ra nhận định.", state: "ready" },
    { title: "Làm rõ bài toán", detail: "Dùng GPT để tách mục tiêu, giả định, giới hạn, quyết định cần đưa ra và việc tiếp theo.", state: "active" },
    { title: "Phản biện", detail: "Dùng Claude để soi giả định yếu, rủi ro kiến trúc, trường hợp khó và độ rõ của cách trình bày.", state: "required" },
    { title: "Thực hiện và lưu lại", detail: "Dùng Codex hoặc Antigravity cho phần việc có ranh giới rõ, rồi lưu câu lệnh, kết quả, bằng chứng kiểm tra và bài học.", state: "next" }
  ]
};

export type StudioAiSetupNote = { id: string; title: string; summary: string };

export const studioAiSetupNotesByLocale: Record<"en" | "vi", StudioAiSetupNote[]> = {
  en: [
    { id: "ai-operating-system", title: "My AI Working System", summary: "This note records how I divide research, planning, review, and repository work across several AI tools while keeping verification and final decisions with me." },
    { id: "ai-driven-engineering-foundation", title: "Engineering Foundations for AI-Assisted Work", summary: "This note keeps the long-term learning direction visible: AI can generate code quickly, but sound engineering still depends on good questions, explicit trade-offs, tested failure modes, and ownership of production behavior." },
    { id: "antigravity-awesome-skills", title: "Antigravity Awesome Skills", summary: "This is not a list of every installed skill. It is the install note I need when I move to a new machine: what to run, where the source lives, and what to ask an agent to restore." },
    { id: "open-design", title: "Open Design", summary: "Open Design is kept here as a design reference and a possible MCP integration for UI work. Its current setup commands and supported tools should be checked in the project documentation before installation." },
    { id: "computer-baseline", title: "Computer setup", summary: "This note is for the non-terminal part of a new engineering machine: folders, browsers, fonts, login flows, and basic safety rules." },
    { id: "terminal-baseline", title: "Terminal setup", summary: "This note keeps the command-line setup close to the actual work: Git, GitHub CLI, Node/Bun, Java/PlantUML, deployment commands, and AI CLI install commands." }
  ],
  vi: [
    { id: "ai-operating-system", title: "Cách tôi phối hợp các công cụ AI", summary: "Ghi chú này nói rõ tôi giao việc gì cho từng công cụ AI, kiểm tra kết quả ở đâu và vì sao quyết định cuối cùng vẫn phải do mình chịu trách nhiệm." },
    { id: "ai-driven-engineering-foundation", title: "Nền tảng kỹ thuật khi làm việc cùng AI", summary: "AI có thể viết mã nhanh, nhưng chất lượng kỹ thuật vẫn phụ thuộc vào câu hỏi đúng, đánh đổi rõ, tình huống hỏng được kiểm thử và người chịu trách nhiệm khi hệ thống vận hành." },
    { id: "antigravity-awesome-skills", title: "Cài thư viện Antigravity Awesome Skills", summary: "Đây không phải danh sách mọi hướng dẫn đã cài. Nó là tờ ghi nhanh khi đổi máy: chạy lệnh nào, nguồn chính ở đâu và cần nhờ AI khôi phục những gì." },
    { id: "open-design", title: "Open Design", summary: "Tôi lưu Open Design như một nguồn tham khảo về thiết kế và một lựa chọn kết nối MCP cho việc làm giao diện. Trước khi cài, cần kiểm tra lại lệnh và công cụ được hỗ trợ trong tài liệu mới nhất của dự án." },
    { id: "computer-baseline", title: "Thiết lập máy tính", summary: "Ghi chú này dành cho phần ngoài dòng lệnh trên một máy kỹ thuật mới: thư mục, trình duyệt, phông chữ, đăng nhập và các nguyên tắc an toàn cơ bản." },
    { id: "terminal-baseline", title: "Thiết lập dòng lệnh", summary: "Ghi chú này giữ những thứ sát với công việc hằng ngày ở cùng một chỗ: Git, GitHub CLI, Node/Bun, Java/PlantUML, lệnh release và lệnh cài các công cụ AI." }
  ]
};
