import "server-only";
import { parseActivityDraft } from "@/lib/activity-workflow";
import type { ActivityDraft, QuizQuestion } from "@/lib/supabase/database";

type Lesson = Pick<ActivityDraft, "category_id" | "title" | "description" | "instructions" | "activity_type"> & {
  questions: QuizQuestion[]; answers: number[]; media?: `${string}.wav` | `${string}.webm`;
};

const choice = (prompt: string, ...choices: string[]): QuizQuestion => ({ prompt, choices });
const entry = (prompt: string, answer: string): QuizQuestion => ({ prompt, choices: [answer], interaction: "entry" });

function music(title: string, description: string, file: Lesson["media"], question: QuizQuestion, answer: number): Lesson {
  return { title, description, category_id: "music", activity_type: "audio", media: file, questions: [question], answers: [answer],
    instructions: "Play the original track and listen for the pattern in the question. You can pause or replay it while you work." };
}

function exercise(category: "skills" | "kids", title: string, description: string, instructions: string, questions: QuizQuestion[], answers: number[]): Lesson {
  return { category_id: category, activity_type: "quiz", title, description, instructions, questions, answers };
}

function animation(title: string, description: string, file: Lesson["media"], transcript: string, question: QuizQuestion, answer: number): Lesson {
  return { title, description, category_id: "video", activity_type: "video", media: file, questions: [question], answers: [answer],
    instructions: `Play this silent original animation featuring a fictional character. You can also read the scene below, then answer the question.\n\nScene description: ${transcript}` };
}

export const starterLessons = {
  "violet-stairs": music("Violet Stairs", "A bright bell melody that climbs and comes back down.", "violet-stairs.wav",
    choice("How does the pitch of the first four bell notes move?", "It rises", "It falls", "It stays on the same note"), 0),
  "pocket-pulse": music("Pocket Pulse", "A compact rhythm with a low pulse and a higher accent.", "pocket-pulse.wav",
    choice("Where do you hear the higher accent in each group of four beats?", "On beat two", "On beat three", "On beat four"), 1),
  "emerald-echo": music("Emerald Echo", "A three-note phrase with a short space before it repeats.", "emerald-echo.wav",
    choice("How many melodic notes play before the first rest?", "Two", "Three", "Four"), 1),
  "night-lantern": music("Night Lantern", "A slow instrumental that begins and ends its phrase on the same note.", "night-lantern.wav",
    choice("Compare the first and last melody notes of the first eight-beat phrase. What do you hear?", "The last note is higher", "The last note is lower", "They have the same pitch"), 2),
  "sunrise-skip": music("Sunrise Skip", "A quick melody that leaves space on the second beat of its opening pattern.", "sunrise-skip.wav",
    choice("Which beat in the first four has no melody note?", "Beat two", "Beat three", "Beat four"), 0),
  "inventory-entry": exercise("skills", "Inventory data entry", "Transfer two values from a fictional intake slip.",
    "Source slip: Order ID INV-204. Item: Desk tray. Quantity: 18. Enter the ID with its hyphen and the quantity as digits. The slip uses fictional data.",
    [entry("Enter the order ID.", "INV-204"), entry("Enter the quantity.", "18")], [0, 0]),
  "proofread-update": exercise("skills", "Proofread a project update", "Correct agreement and spelling in a short work message.",
    "Read the draft: ‘The files is ready for reveiw.’ Choose the clear revision and type the corrected spelling of the final word.",
    [choice("Which revision is correct?", "The files are ready for review.", "The files is ready for review.", "The files are ready for reveiw."), entry("Type the corrected spelling of the final word.", "review")], [0, 0]),
  "match-work-orders": exercise("skills", "Match work orders to teams", "Match a pair of sample requests to the right queues.",
    "Routing guide: Access manages sign-in and permissions. Billing handles invoices. Operations schedules deliveries. Match each request to its queue.",
    [choice("A teammate cannot open a restricted project folder.", "Billing", "Operations", "Access"), choice("An invoice lists the wrong order total.", "Billing", "Operations", "Access")], [2, 0]),
  "supply-calculation": exercise("skills", "Calculate stock needs", "Use simple multiplication and subtraction to plan supplies.",
    "A fictional workshop needs 4 boxes with 6 markers in each box. There are 9 usable markers already in stock. Enter digits only.",
    [entry("How many markers are needed in total?", "24"), entry("How many new markers must be ordered?", "15")], [0, 0]),
  "organize-files": exercise("skills", "Organize project files", "Sort records and put a filing workflow in order.",
    "The client has separate Approved and Drafts folders. Before filing, first verify the version, then choose the folder, and finally record the move.",
    [choice("Where does an unsigned working copy belong?", "Approved", "Drafts", "Either folder"), choice("Which workflow follows the filing instructions?", "File → record → verify", "Verify → file → record", "Record → verify → file")], [1, 1]),
  "picture-pairs": exercise("kids", "Find the picture pairs", "Match animals and shapes by picture and name.",
    "Pick the picture that matches the one in each question. Every picture has a label you can read.",
    [{ ...choice("Match 🐢 Turtle.", "🐸 Frog", "🐢 Turtle", "🐠 Fish"), interaction: "pictures" },
      { ...choice("Match ⭐ Star.", "⭐ Star", "🔵 Circle", "🔶 Diamond"), interaction: "pictures" }], [1, 0]),
  "garden-memory": exercise("kids", "Garden memory game", "Study a row of pictures, hide it, then see what you remember.",
    "Show each pattern and study it for as long as you like. Select Hide pattern before you try to recall the answer.",
    [{ ...choice("Which picture was in the middle?", "🌼 Flower", "🐝 Bee", "🍃 Leaf"), interaction: "memory", cue: "🌼 Flower · 🐝 Bee · 🍃 Leaf" },
      { ...choice("Which picture came first?", "🐞 Ladybird", "🌱 Seedling", "🍓 Strawberry"), interaction: "memory", cue: "🌱 Seedling · 🍓 Strawberry · 🐞 Ladybird" }], [1, 1]),
  "basket-arithmetic": exercise("kids", "Add and subtract with fruit", "Solve two short number puzzles using a fruit basket.",
    "You can count on your fingers, draw dots, or use paper. Type only the number you get.",
    [entry("A basket has 4 pears. You add 3. How many pears are in it now?", "7"), entry("There are 9 apples. You give away 2. How many are left?", "7")], [0, 0]),
  "sequence-trail": exercise("kids", "Follow the sequence trail", "Find what comes next in number and picture patterns.",
    "Look at how each pattern changes. Choose the next item that keeps it going.",
    [choice("What comes after 2, 4, 6, 8?", "9", "10", "12"),
      { ...choice("What comes next? 🌙 Moon · ☀️ Sun · 🌙 Moon · ☀️ Sun", "🌙 Moon", "☀️ Sun", "⭐ Star"), interaction: "pictures" }], [1, 0]),
  "orbit-mail": animation("Orbit Mail · Original animation", "Pip the courier carries a letter across a violet night sky.", "orbit-mail.webm",
    "Pip, a little violet envelope, glides over a dotted path. The mailbox turns green when Pip arrives.",
    choice("What changes colour when Pip arrives?", "The stars", "The dotted path", "The mailbox"), 2),
  "little-lantern": animation("Little Lantern · Original animation", "A lantern named Luma brings light to a dark garden.", "little-lantern.webm",
    "Luma floats across the garden. Three lamps light up one after another once Luma arrives.",
    choice("How do the three garden lamps light up?", "One after another", "All at once", "The lamps stay dark"), 0),
} satisfies Record<string, Lesson>;

type StarterKey = keyof typeof starterLessons;

export function isStarterKey(value: unknown): value is StarterKey {
  return typeof value === "string" && Object.hasOwn(starterLessons, value);
}

export function starterDraft(lesson: Lesson, media: { key: string; type: string } | null) {
  return parseActivityDraft({
    category_id: lesson.category_id, title: lesson.title, description: lesson.description, instructions: lesson.instructions,
    activity_type: lesson.activity_type, reward_points: 5, estimated_minutes: 3, available: true, service_payment_required: false,
    is_demo: false, rights_confirmed: true, media_key: media?.key ?? null, media_type: media?.type ?? null, questions: lesson.questions,
    answer_key: lesson.answers, completion_requirements: "Answer each challenge question correctly.", passing_percent: 100,
  });
}
