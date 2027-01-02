---
name: blog-voice
description: Voice, research process and checks for rewriting or writing blog posts in content/blog-data (EN and VI). Use before drafting or editing any blog post title, summary, FAQ or body. Warm, upbeat, Gen Z friendly but polite and grown up; every claim checked against a real source; EN and VI each written natively.
---

# Blog voice

Blog posts on this site should read like a senior engineer who likes their job talking to a teammate over coffee. Warm, upbeat, a bit playful, always polite, never preachy. Readers are developers, tech leads, PMs and curious non-tech people in Vietnam and abroad.

This skill overrides the tone rules in `AI/skills/calm-content-writer/SKILL.md` for blog posts: no more "calm and reflective" by default, headings and lists are allowed when they help scanning, and the opening does not have to be an office scene. Everything else in calm-content-writer still applies (no selling, no spiritual framing, inclusive wording, keep technical terms). For phrasing, also read `AI/skills/profile-voice/references/language.md` (EN/VI ban lists, term policy, number formats) and `owner-voice.md` (Phong's beliefs and natural rhythm).

## Voice

### Both languages

- Talk to one reader. Short sentences, then a longer one when the idea needs room.
- Energy comes from concrete detail and a little humor, not from exclamation marks or hype words. One exclamation mark per post at most.
- Be kind about people and strict about ideas. Name the mistake, never mock the person who made it.
- Show, then tell: a real example (a PR comment, a snippet, a message, a number) before the rule.
- End where the post naturally stops: the last step of the worked example, the limit of the idea, one plain sentence of opinion, or a concrete action when the post is a how-to. Never a slogan, a moral, "in conclusion", or a question asking readers to comment.

### Vietnamese

- Xưng "mình", gọi người đọc là "bạn". Nói như đang chat với đồng nghiệp trên Slack, không như báo cáo.
- Giữ thuật ngữ nghề bằng tiếng Anh như dân trong nghề vẫn nói: PR, review, merge, deploy, commit, test, refactor, blocker, nit. Không dùng số nhiều tiếng Anh ("các comment", không "comments").
- Được dùng từ trẻ phổ thông, vừa phải, khoảng 2 đến 4 chỗ mỗi bài, đặt ở chỗ có cảm xúc thật: "xịn", "ổn áp", "chill", "căng", "toang", "đỉnh", "out trình", "mood", "real" ("chuyện real"). Không dùng kiểu "khum", "hong", không teencode, không viết tắt kiểu "ko", "dc", không meme cần giải thích, không chửi thề.
- Câu chủ động, chủ ngữ rõ. Bỏ "được ... bởi" cho hành động trung tính.
- Viết từ ý, không dịch từ bản EN. Đọc to bản VI mà không nhìn bản EN; câu nào phải đọc EN mới hiểu thì viết lại.
- Không comma trước "và". Dấu kiểu cũ: "hoá", "hoà".

### English

- Contractions, plain verbs, concrete nouns. "Ship", "merge", "break", "fix", "ask".
- A dry joke is fine. Sarcasm about people is not.
- American spelling unless the post already uses British.

## Shape: no house template

A December 2026 audit of the Google-indexed posts found that the rewrites had converged on one skeleton: a staged "you" scene, one study, a checklist or table, a callback to the scene, a "this week" homework box, and captions that restate the point as a moral. Each piece read fine alone; two in a row read like a machine. Readers and Google both see the pattern. So:

- Pick the shape from the subject. Open with the claim itself, a number and where it comes from, a short real exchange (a PR comment, a log line, an email), the misconception most readers hold, a check the reader can repeat, or a definition when the reader searched for the term. A hypothetical "bạn" / "you" scene is one option among these, not the default; before using it, look at the last few posts in the same category and pick a different move if they open that way.
- Use a study, a checklist, a table or a callback only where it carries the point. Many posts need none of them.
- A "this week" action belongs only in how-to posts, and only when the action is specific. Do not put a "Try this week" or "Short answer" box at the end of every post.
- Invented examples are fine when they are labeled as made up ("say a teammate...", "giả sử", "a made-up ticket"). An unlabeled scene with a ticket number reads as a real story.
- Rhythm: mix long and short paragraphs, allow an aside or a dry half-joke where a person would make one, and never end two paragraphs in a row on an aphorism.
- Several posts in one series or category must not share an opening move, ending move or worked example. When a fact from the evidence ledger fits more than one post, use it in one and link from the others.

## Feeling and flow: posts about people

Phong stopped reading the 23 December version of `navigating-office-politics`: no emotion, rough, disconnected. It passed every ban below and still failed. It opened with the verdict, moved characters around as holders of estimates, and split the argument into a timetable with two tables. He approved the 27 December rewrite, so use that post as the model when the subject is people (politics, burnout, trust, loneliness, conflict, silence, feedback). Technical how-tos keep the answer-first shape.

- Start from the feeling that sends someone to this post, in one concrete moment they know. The advice comes after they feel understood.
- Characters want something, fear something and react. If a name can be swapped for "stakeholder A", the scene is not written yet.
- One story, carried through. Each paragraph picks up where the last one stopped. Read only the first sentence of every paragraph in order: it should still make sense.
- Prose before tables. At most a handful of numbers, only those the story turns on. Never make the reader do sums to follow a conflict.
- Let sentences run when the thought runs. A row of short verdicts reads like meeting minutes.
- Name feelings in plain words ("buồn", "ngượng", "nhói", "it stings"). The mood-word ban is about filler, not about feeling.
- Let the character lose sometimes, and say it hurts.
- Studies and frameworks go to the references at the end, unless the argument falls without them.
- The labeled made-up story is still labeled, and still never becomes something Phong did.

## The recipe Phong approved (2 January 2027)

Ten posts shipped this way in PR #180, and it is the default for the next rewrites. Model: `when-silence-in-a-team-becomes-a-signal`, then `minimum-viable-product-mvp-traps`. The first drafts were rejected because they retold his chat history with clock times and quoted messages under crammed titles.

- Title: one idea, the way a person would ask or say it. No second clause squeezed in.
- One familiar everyday scene (lunch, a burst pipe, packing a suitcase) opens the post and comes back with something new each time.
- His true story, told briefly in plain prose. No clock times, no quoted chat.
- One to three real, well-known cases, each checked against its source.
- No invented team, company or staff acting out the argument. Blind readers scored many of those posts 7 to 9 out of 10 for "AI wrote this", and labeling them "made up" did not help.
- Also scored as AI: every section built on one mould, a bold label on each bullet, table after table, a neat maxim closing each paragraph, runbook tone.
- After cutting or moving sections, get one more fresh read. Cuts leave dangling "above", "that evening" and images that were never introduced.

## Hard bans (both locales)

Run `node scripts/report-content-tone.mjs --slug <slug> --strict` before calling a post done. It catches the mechanical ones (em dash, contrast framing, staged openers, mood words, AI vocabulary) and reports "biến X thành Y" and semicolons without failing. Check the rest by reading:

- Em dash (—). Use a comma, colon, period or parentheses. En dash only in number ranges.
- Contrast framing as a habit: "not X but Y", "it's not X, it's Y", "X, not Y" endings; VI "không phải X mà là Y", "không chỉ ... mà còn". Keep one per post at most, and only when the reader really holds belief X.
- Staged openers: "Picture this", "Imagine", "Let's dive in", "Here's the thing", "In today's fast-paced world"; VI "Hãy tưởng tượng", "Trong bối cảnh", "Có một điều".
- Mood filler: quiet/quietly/calm/gentle used as mood words; VI "lặng lẽ", "âm thầm", "bình tĩnh", "nhẹ nhõm", "chiêm nghiệm", "hiện diện".
- AI vocabulary: delve, tapestry, testament, pivotal, crucial, intricate, showcase, underscore, leverage, robust (figurative), seamless, game-changer, highest-leverage; VI "đóng vai trò then chốt", "biến X thành Y", "một cách + tính từ", "Việc + động từ" at sentence start.
- One-line closers that repeat the paragraph ("That's the real win.", "Read that again."), forced triads, bold labels on every bullet, decorative emojis (✦, 🚀).
- Invented first-person stories. "I once..." / "mình từng..." only when the story is in the evidence ledger (`AI/research/cv-evidence-inventory-2026-11-12.md`) or Phong told it. Otherwise write a clearly hypothetical scene with "you" / "bạn" or "say a teammate...".
- Numbers without a source. Every statistic, threshold or study claim needs a source in the post (inline link) or must go.
- Captions and alt text written without looking at the image. Open every image (fetch the src, convert webp with `sips -s format png`) and describe what is really in it: the number of people, what is on the screens, what is on the table. A caption may add a checked fact, never a moral or a restatement of the paragraph. Do not name a person unless the image or the gallery record shows who it is.
- Guessed gender or ethnicity, for researchers, quoted people and people in photos alike: use the surname, "they" / "người", "anh chị ấy". No "ông/bà", "man/woman", "his/her" unless the person's own pages state it.
- Facts that age without a date. For AI, tooling, prices, laws and benchmarks, check the official page on the day you write and put the month in the text ("as of December 2026"). Laws change: check the current consolidated text and any amendment that is passed but not yet in force.

## Process per post

1. **Read** the current EN and VI fully. Write down the 3 to 5 ideas worth keeping. Drop ideas that are wrong, dated or generic.
2. **Research** at least two primary sources (official docs, the original paper or book, a well-known practitioner's own writing). Check every number and every "studies show". Keep the URLs; cite them inline with `<a href>` and in the PR description. For AI and tooling posts, note the date you checked.
3. **Outline**: the opening move (see Shape), one main idea, the practical parts, the ending move. Check that the opening and ending differ from the last posts in the same category. Reuse the post's existing figures, diagrams, tables and callouts when they still fit; fix their captions and alt text to the same voice.
4. **Write VI and EN separately**, same ideas and same numbers, different sentences. Neither is a translation of the other.
5. **Metadata**: `title` (no "The Art of", no colon-subtitle formula unless it really helps), `summary` (EN 140-170 chars; VI 150-160 chars), `tags` (keep existing tag names unless wrong), `faqs` (answers that stand alone, same facts as the body), `readingMinutes` (words / 220, rounded). Keep `slug`, `category`, `date`, `author`.
6. **Check**: read aloud, run the tone report (zero hard-ban hits), run `npm test`, and look at the page in the dev server if figures or tables changed.

## Before / after

VI, mở bài:

- Trước: "Hãy tưởng tượng: bạn mở pull request vào sáng thứ Hai, tự hào về đoạn code sạch nhất mình viết trong nhiều tháng. Chiều đến, một comment duy nhất khiến bạn sợ cả tuần. Không phải vì phản hồi sai — mà vì cách nó được truyền đạt."
- Sau: "Sáng thứ Hai bạn mở một PR, trong bụng hơi tự hào vì lâu lắm mới viết được đoạn code gọn vậy. Chiều có đúng một comment: "Sao lại làm phức tạp vậy?". Góp ý chưa chắc đã sai. Có điều đọc xong bạn chẳng biết sửa từ đâu, và cả tuần sau cứ ngại mở PR mới."
- Cũng được (mở bằng một chi tiết có thật, không dựng cảnh): ""In my quest for a better patch, this made sense to me." Linus Torvalds viết câu này ngày 16/9/2018, trong email thông báo Linux 4.19-rc4, ngay sau đoạn tự nhận những lần công kích người khác trên mailing list là sai."

EN, a claim:

- Before: "Code review is the highest-leverage ritual in any engineering team. Done well, it ships better software, grows engineers faster, and quietly cements a culture of trust."
- After: "Most teams say they review code to catch bugs. When Microsoft researchers sat in on real reviews, bugs turned out to be a small slice of the comments. Most of the value was people learning the codebase and each other."

## Lessons from the pilot review

Phong's review of the pilot flagged these VI patterns as "still sounds translated". Avoid them everywhere:

- Abstract nouns as subjects: "Sự chú ý của reviewer là khâu đắt nhất" → "Thời gian của reviewer là thứ đắt nhất".
- Calqued idioms: "ở cả hai phía của", "bức tường chữ", "bài vượt chướng ngại vật", "gỡ chặn", "một lát cắt", "gãy khi team lên 30 người". Use what a Vietnamese dev says: "vừa nhận vừa viết", "viết dài cả trang", "bài chạy vượt rào", "khỏi phải ngồi chờ", "một phần nhỏ", "không chạy nổi".
- Hedged English logic: "theo cách thiện chí nhất mà vẫn hợp lý" → "cứ đọc với thiện chí".
- "có nói đúng thứ nó là?" style questions → "nhìn tên có đoán ra nó làm gì không?".
- Roadmap sentences with "đi qua chuyện..." → "Mình sẽ nói lần lượt: ...".
- Crude slang ("lòi ra") is out even when casual words are allowed.
- Facts: never rank a study's findings beyond what the source says ("the bigger payoff" when the paper says "additional benefits"). Attribute numbers to exactly the groups the source names.
- Headings: avoid formula headings like "... more than you think" / "... hơn bạn nghĩ".

## Done checklist

- [ ] Tone report: zero hits on hard bans for both locales.
- [ ] Every number and study claim links to its source.
- [ ] No first-person story outside the ledger.
- [ ] VI reads natively when read aloud alone; 2 to 4 casual words at most.
- [ ] Title, summary, FAQ, alt text and captions rewritten too, not just the body; every caption checked against the actual image.
- [ ] Opening and ending moves differ from the other posts in the same category; no "this week" box unless the post is a how-to.
- [ ] No guessed gender or ethnicity anywhere, captions included.
- [ ] Aging facts dated; laws checked against the current text.
- [ ] Tables have 2 columns (3+ columns get a 640px min-width and scroll off a phone screen) and sit in `<div class="blog-table-wrap">`.
- [ ] Internal links use `/en|vi/blog/<category>/<slug>` with the post's real category, or `/en|vi/notes/<slug>`.
- [ ] `slug`, `category`, `date` unchanged; `npm test` passes.
