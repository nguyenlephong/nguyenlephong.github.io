/**
 * What changed on the site, for its owner: shown in /admin after the unlock, in Vietnamese only.
 * Add a day at the top when a release goes live. The repo is public, so nothing private goes in here.
 */
export type ChangeKind = 'feature' | 'content' | 'fix' | 'base'

export interface ReleaseDay {
  /** Day the changes went live, in Vietnam. */
  date: string
  title: string
  /** First and last pull request of the day. */
  pulls: readonly [number, number]
  changes: Partial<Record<ChangeKind, readonly string[]>>
}

export const CHANGELOG: readonly ReleaseDay[] = [
  {
    date: '2027-01-02',
    title: 'Hai mươi bài blog kể lại bằng chuyện đời thường',
    pulls: [180, 181],
    changes: {
      content: [
        'Viết lại mười bài: làm hỏng production, dán dữ liệu công ty vào ChatGPT, retro, đọc code, event-driven, phòng họp im lặng, MVP, tuần đầu của developer mới, pre-mortem, dev 10x. Bài nào cũng đi theo một cảnh quen ngoài đời, như xếp vali, nhà rò nước, thẻ rung chờ món, kèm chuyện có thật của Zappos, GitLab, Amazon, Etsy hay LinkedIn có dẫn nguồn.',
        'Chín trong mười bài có tựa mới, ngắn và hỏi đúng một ý.',
        'Viết lại thêm mười bài từng đọc giống AI viết nhất: góp ý, action item, tìm lỗi khi chưa biết ở đâu, hỏi ai trước khi làm tính năng, bảo mật cho team nhỏ, AI đọc ảnh, lối vào khẩn cấp, serverless, đo phần mềm, viết code sẵn cho tương lai. Bài nào cũng có một chuyện thật của mình, và cả mười bài có tựa mới.',
      ],
    },
  },
  {
    date: '2027-01-01',
    title: 'Mười bài blog viết lại từ việc thật',
    pulls: [178, 179],
    changes: {
      content: [
        'Viết lại mười bài: context engineering, ADLC, outbox pattern, idempotency key, bốn cách đỡ khi dịch vụ bên kia im lặng, vector database, từ software engineer lên engineering manager, thôi đuổi theo code hoàn hảo, dùng AI viết test, viết prompt. Bài nào cũng mở bằng một chuyện đã làm thật, bỏ nhân vật và công ty đặt ra, cắt bớt phần khô.',
        'Bài về viết prompt có tựa mới: con bug đặt ra được thay bằng một buổi chiều nhờ AI review ba lần cho cùng một thay đổi, kèm prompt gộp cả ba.',
      ],
    },
  },
  {
    date: '2026-12-31',
    title: 'Hai bài về lừa đảo bằng AI, có clip xem ngay trong bài',
    pulls: [177, 177],
    changes: {
      feature: ['Bài blog nhúng được clip YouTube và video tự lưu, clip chỉ tải khi người đọc kéo tới.'],
      content: [
        'Bài mới về deepfake lừa đảo: kẻ gian giả giọng, mặt và số gọi đến bằng công cụ gì, kịch bản "con đang cấp cứu", bốn bước gọi lại và tin nhắn soạn sẵn để gửi ba mẹ.',
        'Bài mới về bảy kịch bản lừa đảo có thể tới trong năm 2027 và việc cần làm trước với từng kịch bản.',
      ],
      fix: ['Năm ở chân trang lấy lúc build, nên qua năm mới trang không bị lỗi khi tải.'],
    },
  },
  {
    date: '2026-12-30',
    title: 'Chín bài blog viết lại từ việc thật',
    pulls: [176, 176],
    changes: {
      content: [
        'Viết lại chín bài: xu hướng AI 2026, microservices tốn những gì, ngắt quãng và con số 23 phút, kiểm câu trả lời của AI, quyền tự chủ của AI agent, đánh giá LLM, big corp với startup và outsourcing, Scrum, đồng nghiệp giỏi mà khó làm chung. Bỏ nhân vật và công ty đặt ra, ví dụ nào còn lại đều ghi rõ là ví dụ.',
        'Bài về đồng nghiệp giỏi mà khó làm chung có tựa mới: cuốn nhật ký ba tháng đặt ra được thay bằng cách nói chuyện, bốn luật chung và một mẫu chép được.',
      ],
    },
  },
  {
    date: '2026-12-29',
    title: 'E-Slang để ôn từ đã học, chín mươi lượt viết lại bài blog',
    pulls: [161, 175],
    changes: {
      feature: [
        'E-Slang ở /apps/english có 258 thẻ từ kho tiếng Anh đã học, bốn cách ôn: lật thẻ, điền từ, quiz và nghe. Từ nhớ thì gặp thưa dần, từ quên thì quay lại ngay trong lượt.',
        'Bấm nhầm thì chấm lại được. Hết lượt có danh sách từ vừa quên, bộ "Từ khó" gom những từ hay quên, và tiến độ chép được sang máy khác.',
      ],
      content: [
        'Viết lại mười bài: shift-left security, LLM hiểu được tới đâu, ADR cho người vào sau, trunk-based development, biến comment review thành trí nhớ của team, acceptance criteria, cognitive debt khi code với AI, chạy LLM ở máy mình, review code tử tế, đi làm ở startup.',
        'Viết lại thêm mười bài: brief cho tính năng AI, bắt AI nói ra giả định, đưa demo AI lên production, điều AI không biết nếu chỉ đọc prompt, chat dài thì AI quên, review code cho người đọc sau, thấy chỗ vướng trước khi thành đổ lỗi, observability, hexagonal architecture, feature flag.',
        'Lệnh, script và template trong hai mươi bài này được soát riêng và chạy lại, chỗ nào chép về dễ hỏng thì đã sửa.',
        'Viết lại mười bài bằng ngôi thứ nhất, từ việc thật thay cho nhân vật đặt ra: bắt AI nói ra giả định, AI agent, AI workflow, TDD, cắt nhỏ thay đổi do AI viết, viết pull request, review code tử tế, màn hình nói thật khi dữ liệu trễ, sự đều đặn, dùng AI mà vẫn hiểu việc mình làm.',
        'Viết lại thêm mười bài theo cách đó: dùng AI hằng ngày, ba cấp độ dùng AI, chat dài thì AI quên, câu trả lời AI nghe quá trơn, dùng AI đọc codebase, legacy code, nghĩ mãi không quyết, đổi scope giữa sprint, status update, góp ý cho đồng nghiệp. Hai bài về quyết định và scope có tựa mới.',
        'Thêm mười bài nữa: giảm hallucination, hỏi nguồn AI đang dựa vào, năm phút đầu của buổi system design, acceptance criteria, cognitive debt, AI và từng vai trò trong team, kèm dev mới, refactor bằng AI, trunk-based, feature flag. Bài kèm dev mới có tựa mới, xoay quanh chuyện chọn bài thử việc.',
        'Và mười bài về kiến trúc với cách làm việc: observability, monolith hay microservices, ADR, database per service, eventual consistency, hexagonal architecture, chia code theo feature hay layer, commit message, offer startup, shift-left security.',
        'Thêm mười bài nữa: API gateway, scale database, dependency injection, ví dụ hexagonal bằng TypeScript, micro-frontend, saga, so sánh Clean, Onion và Hexagonal, TDD với BDD và DDD, tra cứu bằng AI, daily standup. Bài nào không có chuyện thật thì vào thẳng vấn đề.',
        'Và mười bài về AI với chuyện làm chung: kèm người, đưa demo AI lên production, estimate task, chạy LLM ở máy mình, đạo đức trong sản phẩm AI, RAG, friction log, làm việc async, đánh giá cuối năm, LLM hiểu được tới đâu. Mỗi bài đi theo một ví dụ từ đầu tới cuối, và ghi rõ đó là ví dụ đặt ra.',
        'Mười bài cuối của lượt này: điều AI không biết nếu chỉ đọc prompt, OKR cho team kỹ thuật, postmortem không đổ lỗi, báo cáo với sếp không làm kỹ thuật, biến comment review thành trí nhớ của team, làm ở công ty lớn, 1:1, giao AI viết nháp đầu, review cho người đọc sau, xin giúp đỡ. Bài nào có mẫu để chép thì mẫu nằm ngay trong bài.',
        'Bài mới "Đặt mục tiêu năm mới sao cho tháng Ba vẫn còn làm", kèm mẫu năm dòng và nguyên một năm điền sẵn cho engineer 5 năm kinh nghiệm. Viết lại lần hai theo một mạch: tờ mục tiêu là lá thư gửi cho mình của một tối tháng Ba, đọc tới đâu cầm bút viết tới đó.',
      ],
      fix: [
        'Trên máy chậm, phím Tab có lúc nhảy qua nút công cụ đọc ở cuối bài. Nay nút nhận phím ngay khi vừa hiện.',
      ],
    },
  },
  {
    date: '2026-12-28',
    title: 'Năm mươi bài blog viết lại, chữ canh đều hai mép, nền hạt biết nghỉ',
    pulls: [155, 160],
    changes: {
      content: [
        'Viết lại mười bài: làm rõ yêu cầu khi phỏng vấn, nghĩ mãi không quyết được, xin giúp đỡ, kèm junior, postmortem không đổ lỗi, đánh giá cuối năm, 1:1, AI và các vai trong team, giữ thói quen, sửa legacy code. Mỗi bài mở bằng một cảm giác quen thuộc và đi theo một câu chuyện.',
        'Viết lại thêm mười bài về AI và cách làm việc: AI workflow, ba cấp độ dùng AI, dùng AI mà không gửi luôn cái đầu, câu trả lời AI nghe quá trơn, daily standup, pull request, status update, estimate, xin chen việc giữa sprint, làm việc async.',
        'Viết lại thêm mười bài kỹ thuật và làm việc nhóm: TDD, BDD, DDD, micro-frontend, chia code theo feature hay layer, monolith hay microservices, dependency injection, dùng AI đọc codebase, cắt nhỏ thay đổi do AI viết, commit message, mentor junior, góp ý cho đồng nghiệp.',
        'Viết lại thêm mười bài: port và adapter, so sánh Clean, Onion và Hexagonal, scale database, dữ liệu trong hệ thống nhiều service, RAG, giảm hallucination, hỏi AI đã đọc gì, dùng AI để tìm mà vẫn tự quyết, OKR cho team kỹ thuật, làm ở công ty lớn.',
        'Viết lại thêm mười bài: màn hình nói thật khi dữ liệu trễ, API gateway, eventual consistency, saga, giao AI viết nháp đầu, dùng AI để refactor, AI agent, generative AI hằng ngày, TDD có đáng công, báo cáo với sếp không làm kỹ thuật.',
        'Các prompt, template, config và lệnh mẫu trong bốn mươi bài sau được một lượt soát riêng, chỗ nào chép về dễ hỏng thì đã sửa.',
        'Các mẫu để chép trong mười bài đầu (action sau sự cố, bản review, bảng eval, ghi chú chọn database) được soát lại để chép về là dùng được.',
      ],
      fix: [
        'Chữ trong bài blog và ghi chú rộng bằng hình, bảng và khối code, không còn lệch về bên trái.',
        'Hai bảng cùng tiêu đề cột trong một bài giờ có tên riêng, người dùng trình đọc màn hình phân biệt được.',
        'Nền hạt ở trang chủ và trang Ảnh chậm dần rồi đứng yên sau 40 giây không ai động vào. Động chuột hay cuộn trang là chạy tiếp.',
        'Nền ở trang chủ, Ảnh, Lối đọc và /guess chạy tiếp đúng từ hình đang dừng, không còn nhảy sang hình khác.',
      ],
      base: [
        'Bài kiểm tra hiệu năng của trang chủ chạy lại được, và đo thêm mức CPU khi nền đã nghỉ.',
      ],
    },
  },
  {
    date: '2026-12-27',
    title: 'Sáu bài về con người trong team, viết lại cho có cảm xúc',
    pulls: [154, 154],
    changes: {
      content: [
        'Viết lại sáu bài: khéo ở công sở, burnout, làm dev một mình, tử tế ở công sở, team đa dạng, team bận mà lạc hướng. Mỗi bài mở bằng một cảm giác quen thuộc và đi theo một câu chuyện từ đầu tới cuối.',
        'Nghiên cứu và số liệu trong các bài đó dời xuống phần tham khảo.',
        'Hai bài lấy lại tựa đầu tiên: "Khéo ở công sở mà vẫn giữ được mình" và "Nỗi cô đơn khi làm phần mềm một mình".',
      ],
    },
  },
  {
    date: '2026-12-26',
    title: 'Broom vào trang Ứng dụng, quét thử được ngay trên trang',
    pulls: [150, 153],
    changes: {
      feature: [
        'Trang Ứng dụng có thêm Broom, app dọn ổ đĩa cho Mac. Phần chơi thử là mâm sơn mài rắc bụi vàng, mỗi hạt là 10 MB trên một ổ đĩa thật.',
        'Kéo chổi thì bụi dọn được ghép thành số GB lấy lại, còn thứ không nên xoá đổi sang đỏ rồi tự về chỗ. Dùng bàn phím cũng được.',
        'Trang Lối đọc có hạt chạy theo từng lối trên bản đồ. Rê vào lối nào thì lối đó sáng lên, kéo số phút thì hạt mờ dần ở đoạn chưa đủ giờ đọc.',
        'Phần danh sách bên dưới có chín dòng hạt chảy dọc hai bên, đọc tới lối nào thì dòng đó sáng.',
        'Nền bản đồ Lối đọc là một mạng nấm nhầy mọc ra từ chữ "Bạn", tự dò đường giữa các bài và bò theo con trỏ. Điện thoại không có chỗ nên chỉ giữ hạt trên từng lối.',
      ],
      content: [
        'Bài mới "Ổ Mac đầy vì đâu: xoá 6,1 GB mà chỉ trống thêm 2,3 GB", kèm các lệnh tự đo trên máy mình.',
        'Viết lại 173 bài và ghi chú theo giọng của mình: một ví dụ đi suốt bài, số liệu tính lại, nghiên cứu dời xuống phần tham khảo.',
        'Trang Lối đọc gọi người đọc là "Bạn" thay cho "Tôi".',
      ],
      fix: [
        'Mở lại bài đang đọc dở thì về đúng chỗ cũ, kể cả khi cuộn trước lúc trang tải xong hoặc rời trang thật nhanh.',
        'Ai ghé trang chủ trước rồi mở Lối đọc thì thấy hạt của trang chủ thay cho hạt trên từng lối. Lỗi nằm ở phần lưu trang để đọc offline, ảnh hưởng mọi phần chạy nền của site, nay đã hết.',
      ],
    },
  },
  {
    date: '2026-12-25',
    title: 'Mở bài nhanh hơn, tìm kiếm hiểu tiếng Việt và xem ảnh dễ hơn trên điện thoại',
    pulls: [145, 149],
    changes: {
      feature: [
        'Link trong bài, trong danh sách và ở trang chủ mở ngay, không còn tải lại cả trang.',
        'Tìm bằng từ tiếng Việt như "bảo mật", "kiệt sức", "triển khai" cũng ra bài gắn thẻ tiếng Anh, và có ghi vì sao bài đó khớp.',
        'Trang Ảnh: vuốt để chuyển ảnh, nút Back đóng ảnh đang xem, bộ lọc còn nguyên khi tải lại hoặc gửi link.',
        'Bài viết ghi ngày cập nhật.',
        'Link RSS có ở mọi bài, mỗi mục trong RSS có ảnh.',
        'Bảng rộng trên điện thoại mờ dần ở mép để biết còn cột phía sau.',
        'Điện thoại xoay ngang thì bài viết dùng trọn màn hình.',
        'Vào trang gốc sẽ mở đúng ngôn ngữ đã chọn lần trước. App cài về máy cũng vậy.',
        'Cuối bài chỉ gợi ý những bài chưa được nhắc trong bài đó.',
        'Trang blog bằng tiếng Pháp, Nhật, Hàn, Trung có sáu bài nên đọc trước.',
        'Bản đồ hệ thống trong Studio đọc được và kéo được trên điện thoại.',
        'Mục lục bài viết có luôn phần câu hỏi thường gặp.',
        'Bài trong series: đọc xong là thấy ngay phần tiếp theo.',
        'Tìm "senior là gì" hay "what is a pull request" ra đúng bài. "burn out", "unit test", "nhảy việc" không còn ra trắng.',
        'Trang /guess có nền 3D dâng lên ở chỗ người chơi đoán rồi chạy tới đáp án. Máy vẽ nền ở luồng riêng nên trang vẫn mượt.',
        'Quiz /guess hỏi thêm mức chắc chắn, so điểm với 200.000 máy đoán mò, cho chơi riêng phần tiền hoặc phần nghề, và đoán lại câu sai.',
        'Kết quả /guess lưu được thành ảnh, hoặc gửi link thách bạn bè đoán cùng 12 câu.',
        'Bản đồ đáp án trong /guess: kéo hai thanh là thấy đáp án đổi ra sao.',
        'Trang /paths vẽ 8 lối đọc thành bản đồ. Kéo số phút đang có để xem mỗi lối đi được tới đâu.',
        'Người đọc tự xếp lối đọc của mình, gửi link cho bạn, và thấy chặng kế ở cuối từng bài.',
        'Lối đọc thêm được vào lịch, mỗi ngày một bài, hoặc lưu lại để đọc lúc mất mạng.',
      ],
      content: [
        'Bài mới "Ứng viên run, né mắt: đừng chấm điểm, hỏi tiếp đi", kèm phiếu chấm phỏng vấn chép về dùng được.',
        'Bài mới "Có index rồi sao query vẫn chậm? Đếm block là ra", có số đo thật trên PostgreSQL.',
        'Bài mới "Streak Duolingo 1.054 ngày, năm 2024 học 2,5 phút mỗi ngày".',
        'Bài mới "Vì sao mình gỡ dòng "4.000 commit" khỏi CV".',
        'Trả lời thẳng những câu người đọc hay tìm trên Google: event-driven là gì, khác event streaming ở đâu, vì sao event dồn trong queue, pull request là gì, senior engineer là gì, mid-level mất bao nhiêu năm.',
        'Code mẫu bài saga không còn huỷ đơn đã trả tiền khi gửi email lỗi.',
        'CV tiếng Pháp, Nhật, Hàn, Trung khớp số liệu với bản tiếng Anh và tiếng Việt.',
        'Viết lại câu chữ ở trang trống, trang mất mạng và trang 404 để biết bước tiếp theo.',
      ],
      fix: [
        'Gõ /blog hoặc /about thiếu ngôn ngữ, hoặc địa chỉ có hai dấu gạch chéo, không còn báo lỗi.',
        'Trang không còn trắng khi trình dịch của trình duyệt đổi chữ trên trang.',
        'Mở một bài ở hai tab không còn đếm hai lượt thả tim.',
        'Màu, font và nền đọc chọn ở tab này áp dụng luôn cho các tab khác.',
        'Mạng chậm không còn bị báo nhầm là mất mạng.',
        'Menu điện thoại đóng lại khi quay về trang, và cuộn được tới cuối trên màn hình nhỏ.',
        'Phần so mô tả công việc không còn nhận nhầm từ thường ngày thành kỹ năng.',
        'Code đủ rõ trên cả bảy nền đọc.',
        'Trang Ảnh trả lại bộ nhớ khi rời đi.',
        'Dùng bàn phím không còn mất chỗ sau khi lọc, chuyển trang hoặc bấm link tới một mục.',
        'Phím Tab tới được nút công cụ đọc ở cuối bài, và nút tròn không còn méo thành vuông.',
        'Chỗ đang đọc dở vẫn được nhớ khi vừa cuộn xong đã bấm link.',
        'Thanh trích dẫn không còn tràn ra ngoài màn hình điện thoại.',
        'Bấm vào một dự án trên CV ở điện thoại, tiêu đề không còn bị menu che.',
        'Phần so CV với tin tuyển dụng trích đúng câu làm bằng chứng.',
        'Chân trang tiếng Việt ghi tên có dấu.',
      ],
      base: [
        'Trang danh sách và trang bài nhẹ hơn khoảng 3,4 KB CSS mỗi trang.',
        'Mọi ghi chép đều bắt buộc có tên tác giả.',
        'Mỗi lần sửa code đều có trình duyệt tự bấm thử tám việc người đọc hay làm.',
      ],
    },
  },
  {
    date: '2026-12-24',
    title: 'Đoán số, lộ trình đọc và ảnh chia sẻ riêng cho từng trang',
    pulls: [128, 144],
    changes: {
      feature: [
        'Đoán số rồi tự chỉnh: 12 câu hỏi trong bài, đoán trước, xem đáp án rồi thay số để tính lại.',
        'Quiz /guess gom cả 12 câu, chấm độ lệch và gửi được câu hỏi cho bạn bè.',
        'Lộ trình đọc /paths theo 8 hoàn cảnh, ví dụ vừa lên lead hay đang tính mua nhà.',
        'Xem trước bài khi rê chuột hoặc focus vào link.',
        'Cuối bài có danh sách bài khác từng nhắc tới bài này, kèm đúng câu văn.',
        'Lọc bài theo thời gian đang có: 5 phút, 10 phút, lâu hơn.',
        'Dấu "Đã đọc" và "Mới từ lần ghé trước" trên thẻ bài, chỉ lưu trong trình duyệt của người đọc.',
        'Đổi ngôn ngữ giữa bài vẫn giữ đúng đoạn đang đọc.',
        'Hình vẽ có thứ tự tự chạy từng bước khi cuộn tới, có nút xem lại.',
        'Nút copy cho mọi đoạn code.',
        'Bản in chỉ còn bài viết, chữ đen trên nền trắng.',
        'Trang 404 gợi ý bài gần đúng khi địa chỉ gõ sai hoặc bị cắt.',
        'Mỗi trang có ảnh chia sẻ riêng, đúng ngôn ngữ của trang đó.',
        'Bấm vào hình nào trong bài cũng phóng to được, kéo và zoom được trên điện thoại.',
        'Mở mục lục ở bất cứ đoạn nào của bài trên điện thoại.',
        'Cuối bài còn một gợi ý đọc tiếp, thay cho nhiều khối link trùng nhau.',
        'Trang blog hiện bài ngay màn hình đầu. Tìm không ra thì có gợi ý lộ trình đọc.',
        'Năm mảng trong sơ đồ năng lực trên CV có link tới bài viết về đúng việc đó.',
      ],
      content: [
        'Viết lại 22 bài blog cuối cùng còn theo khuôn mẫu, cả tiếng Việt lẫn tiếng Anh, thêm 8 hình vẽ.',
        'Đăng bản tiếng Anh của bài về ý tưởng dùng AI hằng ngày.',
      ],
      fix: [
        'Ngày đăng không còn lệch một ngày với người đọc ở phía tây UTC.',
        'Tìm kiếm tự tải lại sau khi lỗi, và không nhảy trang khi người dùng đang gõ tiếng Nhật, Trung, Hàn.',
        'Giữ đúng giao diện sáng tối, font và nền đọc đã chọn.',
        'Tham số chiến dịch utm không còn mất khi vào từ trang gốc hoặc khi tìm kiếm.',
        'Một phần tải lỗi không còn làm trắng cả trang.',
        'Bấm Kinh nghiệm hoặc Dự án trên header giờ dừng đúng mục, trước đây có lúc lệch tới 4.398px.',
        'iPhone không còn biến các mốc thời gian trên CV thành link gọi điện.',
        'Menu chọn font và nền đọc không còn lệch ra ngoài màn hình điện thoại.',
        'Header và ô tìm kiếm không bị cắt khi trình duyệt đặt chữ cỡ rất lớn.',
        'Tắt JavaScript vẫn thấy menu chính trên điện thoại.',
        'Bản in CV đủ mọi gạch đầu dòng, chữ đậm, không còn tờ trắng cuối.',
      ],
      base: [
        '962 ảnh có thêm bản nhỏ cho điện thoại.',
        'Nâng lên Next.js 16.5.3, Firebase 13.5.1 và Node 24.',
        'Gộp phần dùng chung của blog và notes, bỏ code chết và test trùng.',
      ],
    },
  },
  {
    date: '2026-12-23',
    title: 'CV gói trong một tờ A4 và viết lại phần lớn blog',
    pulls: [116, 127],
    changes: {
      feature: ['PDF CV mới: một tờ A4 hai mặt, mở đầu bằng kết quả.'],
      content: [
        'Viết lại các bài blog về AI, kiến trúc, kế hoạch, đội nhóm, văn hóa và các bài suy ngẫm, bám vào câu người đọc hay tìm.',
        'Thống nhất số liệu BonBon và LogiUP giữa trang chủ, README và CV.',
      ],
      fix: ['Bảng hai cột tự xuống dòng trên điện thoại thay vì phải kéo ngang.', 'Đoạn code gập lại được trông rõ là một nút bấm.'],
    },
  },
  {
    date: '2026-12-22',
    title: 'Viết lại các bài Google đã index',
    pulls: [109, 115],
    changes: {
      content: [
        'Viết lại bài blog và ghi chép theo nguồn đã kiểm tra, ưu tiên trang Google đã index.',
        'Thêm năm câu chuyện thật vào bài.',
        'Trả lại ý gốc của tác giả ở các ghi chép từng bị rút gọn.',
      ],
    },
  },
  {
    date: '2026-12-21',
    title: 'Mười ghi chép về lãnh đạo, quan hệ và truyện xưa',
    pulls: [108, 108],
    changes: { content: ['Viết lại mười ghi chép theo nguồn đã kiểm tra.'] },
  },
  {
    date: '2026-12-20',
    title: 'Vai trò đang tìm ở đầu trang chủ và một đợt dọn code',
    pulls: [103, 107],
    changes: {
      feature: ['Đầu trang chủ ghi rõ các vai trò đang tìm, Engineering Manager đứng trước.'],
      content: ['Viết lại mười ghi chép về sách và tâm lý.'],
      fix: ['Tiến độ đọc, thời gian đọc và chia sẻ câu trích chạy đúng trên điện thoại.', 'Bảng từ ba cột trở lên kéo ngang được trên điện thoại.'],
      base: ['Bỏ code, style và thư viện không còn dùng.', 'Thư viện chuyển động chỉ tải ở trang cần tới.'],
    },
  },
  {
    date: '2026-12-18',
    title: 'Mười bài blog và ba mươi ghi chép có nguồn',
    pulls: [101, 102],
    changes: { content: ['Viết lại mười bài blog chung chung nhất thành câu chuyện có nguồn.', 'Dựng lại ba mươi ghi chép trên dữ kiện đã kiểm tra.'] },
  },
  {
    date: '2026-12-16',
    title: 'LogiUP kể theo luồng tờ khai xuất',
    pulls: [99, 100],
    changes: {
      feature: ['Phần LogiUP trên trang chủ kể theo luồng OCR và trích xuất chứng từ của tờ khai xuất.'],
      content: ['Viết lại mười ghi chép và kiểm tra lại từng con số.'],
    },
  },
  {
    date: '2026-12-15',
    title: 'Trang chủ cho nhà tuyển dụng',
    pulls: [94, 98],
    changes: {
      feature: [
        'Nhà tuyển dụng so được vị trí của họ với hồ sơ và gửi bản tóm tắt cho đồng nghiệp.',
        'Mỗi con số ở Zalo có phần giải thích cách đo.',
        'Trang ghi chép mở đầu bằng một câu khác nhau ở mỗi lần ghé.',
      ],
      content: ['Viết lại mười ghi chép, mỗi bài một ý dùng được ngay, và bài về nên trả khoản nợ nào trước.'],
    },
  },
  {
    date: '2026-12-14',
    title: 'Đọc tiếp, chia sẻ đoạn văn và tìm kiếm mới',
    pulls: [91, 93],
    changes: {
      feature: [
        'Quay lại bài dài thì được mời đọc tiếp từ chỗ dừng.',
        'Bôi đen một câu để lấy link mở đúng câu đó.',
        'Danh sách bài được đọc nhiều ở blog và notes.',
        'Theo dõi bài mới bằng RSS từ khung tác giả.',
        'Tìm kiếm chịu được lỗi gõ và dùng tốt trên điện thoại.',
      ],
      content: ['Viết lại mười ghi chép theo nguồn.'],
    },
  },
]
