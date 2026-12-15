// Recruiter FAQ on the homepage, English and Vietnamese only. Drafted from the evidence ledger, Phong's
// posts and the site copy (sources: AI/research/cv-faq-draft-2026-12-15.md), reviewed by Phong 2026-12-15.

export interface FaqBook {
  title: string
  items: Array<{ q: string; a: string }>
}

export const faq: Record<string, FaqBook> = {
  en: {
    title: 'I would ask about the three roles and the seven months too.',
    items: [
      {
        q: 'What role are you looking for, and where?',
        a: 'Staff or Principal Engineer, Lead Fullstack or Product Engineer, or Engineering Manager. I am based in Ho Chi Minh City and can work there or remotely on UTC+7. I do my best work on a product real users depend on, with a team that wants to keep shipping.',
      },
      {
        q: 'How do you hold three roles at once?',
        a: 'Zalo PC is my full-time job: I am Lead there, own sync, backup and storage on the desktop client, and since November 2026 also lead the Core team. LogiUP, where I am Tech Lead for a team of four, and BonBon Mobility, which I co-founded, take the time outside Zalo. Both are set up so work does not wait on me: the architecture and team rules live in written specs, and at BonBon I have two co-founders beside me. If the role you are hiring for needs some of that time back, I will say so in the first call and we can work out what changes.',
      },
      {
        q: 'Why did you leave Zalo for NDSVN in August 2025, and why go back as Lead seven months later?',
        a: 'In August 2025 I left Zalo PC for my first Lead title, at NDSVN, right after a CTO transition: technical ownership of a delivery team of 8 developers and 3 QC. I wanted to find out whether I could run a whole team, and that job gave me one from the first week. Zalo hired me back as Lead in March 2026, and while I was still on probation we took PC message backup with restore on mobile live in 2 sprints. I came back because what NDSVN taught me about running a team is worth most on a product with 18M+ MAU.',
      },
      {
        q: 'NDSVN lasted about seven months. What happened there?',
        a: 'Within 2 weeks of the CTO transition the team was back on sprint pace. I started with a 1:1 with each person, then wrote down who owns which part, a release playbook and a structured interview loop, and I built a feature-flag platform for 30+ tenants (about 40k users). By March 2026 the team could run on those written rules without me. When Zalo offered me the Lead role, I took it and handed over before I left.',
      },
      {
        q: 'How large a team have you led, and do you prefer the Staff track or the EM track?',
        a: 'The largest team I led was at NDSVN: 8 developers and 3 QC. At LogiUP I lead a team of four, at PrimeData I led the front-end team of four, and since November 2026 I also lead the Zalo PC Core team. Either title works for me as long as I still write the hard parts and set up the team so decisions do not wait on me. If it is EM, I keep my hands in the code: read PRs, pair now and then, fix small bugs, and leave the hardest ticket to the team.',
      },
    ],
  },
  vi: {
    title: 'Nếu tôi là người tuyển, tôi cũng sẽ hỏi về ba vai trò cùng lúc và bảy tháng ở NDSVN.',
    items: [
      {
        q: 'Đang tìm vị trí nào, làm ở đâu?',
        a: 'Tôi tìm vị trí Staff/Principal Engineer, Lead Fullstack / Product Engineer hoặc Engineering Manager. Chỗ làm ở TP. Hồ Chí Minh, hoặc remote theo giờ UTC+7. Tôi làm tốt nhất ở những sản phẩm có người dùng trông vào mỗi ngày, cùng một team muốn ship đều tay.',
      },
      {
        q: 'Làm cùng lúc ba vai trò thì chia thời gian thế nào?',
        a: 'Zalo PC là việc toàn thời gian của tôi: tôi làm Lead, phụ trách sync, sao lưu và lưu trữ trên app desktop, từ tháng 11/2026 dẫn thêm team Core. LogiUP (Tech Lead, team bốn người) và BonBon Mobility (đồng sáng lập) tôi làm trong phần thời gian còn lại. Hai chỗ này đều dựng để việc không phải chờ tôi: kiến trúc và cách team làm việc đều viết thành spec, còn ở BonBon tôi có hai người đồng sáng lập đi cùng. Nếu vị trí bên bạn cần lấy lại một phần thời gian đó, tôi sẽ nói rõ ngay buổi đầu để hai bên cùng tính.',
      },
      {
        q: 'Vì sao tháng 8/2025 rời Zalo sang NDSVN, rồi bảy tháng sau quay lại làm Lead?',
        a: 'Tháng 8/2025 tôi rời Zalo PC sang NDSVN, nhận chức danh Lead đầu tiên ngay sau đợt chuyển giao CTO, phụ trách kỹ thuật cho team delivery 8 developer và 3 QC. Lúc đó tôi muốn thử xem mình có dẫn nổi cả một team hay không, mà NDSVN giao team cho tôi ngay từ tuần đầu. Tháng 3/2026 Zalo nhận tôi quay lại làm Lead; còn đang thử việc thì team đã đưa sao lưu tin nhắn trên PC, khôi phục trên điện thoại, lên bản chính thức sau 2 sprint. Tôi quay lại vì những gì học được ở NDSVN về dẫn team đáng dùng nhất ở một sản phẩm hơn 18 triệu MAU.',
      },
      {
        q: 'Ở NDSVN khoảng bảy tháng, chuyện gì đã xảy ra?',
        a: 'Chỉ 2 tuần sau đợt chuyển giao CTO, team đã theo kịp nhịp sprint. Tôi bắt đầu bằng 1:1 với từng bạn, rồi viết ra ai own phần nào, playbook release và quy trình phỏng vấn có cấu trúc; cũng ở đó tôi xây nền tảng feature flag cho 30+ tenant, khoảng 40.000 người dùng. Tới tháng 3/2026 team đã chạy được theo những gì viết ra mà không cần tôi. Zalo mời quay lại làm Lead thì tôi nhận, bàn giao xong mới đi.',
      },
      {
        q: 'Đã dẫn team lớn nhất bao nhiêu người? Muốn đi hướng Staff hay EM?',
        a: 'Team lớn nhất tôi dẫn là ở NDSVN, gồm 8 developer và 3 QC. Ở LogiUP tôi dẫn team bốn người, ở PrimeData từng dẫn team front-end bốn người, từ tháng 11/2026 dẫn thêm team Core của Zalo PC. Staff hay EM thì title nào cũng được, miễn là tôi vẫn tự viết những phần khó nhất và không để team phải đứng chờ tôi. Nếu làm EM, tôi vẫn giữ tay trong code: đọc PR, thỉnh thoảng pair, sửa bug nhỏ, còn ticket khó nhất để team làm.',
      },
    ],
  },
}
