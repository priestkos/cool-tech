export type FixtureId = "human-prose" | "ai-prose" | "mixed-prose" | "short-prose"

export type Fixture = {
  id: FixtureId
  title: string
  description: string
  text: string
}

const WALDEN =
  "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary. I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close, to drive life into a corner, and reduce it to its lowest terms, and, if it proved to be mean, why then to get the whole and genuine meanness of it, and publish its meanness to the world; or if it were sublime, to know it by experience, and be able to give a true account of it in my next excursion."

const AI_PROSE =
  "In today's rapidly evolving digital landscape, organizations must leverage cutting-edge solutions to unlock unprecedented value and drive transformative outcomes. By embracing a holistic, end-to-end approach, stakeholders can seamlessly synergize cross-functional initiatives while maintaining robust operational excellence. Furthermore, it is imperative to cultivate a culture of continuous innovation, empowering teams to iterate thoughtfully and scale intelligently. Ultimately, success hinges on aligning strategic vision with execution discipline, ensuring sustainable growth and resilient performance across the entire value chain."

const MIXED_PROSE = `${WALDEN}\n\n${AI_PROSE}`

const SHORT = "The morning air was crisp. Birds sang over the quiet lane."

export const FIXTURES: Fixture[] = [
  {
    id: "human-prose",
    title: "Human (Thoreau)",
    description: "Public-domain prose — expect Human or low AI share.",
    text: WALDEN,
  },
  {
    id: "ai-prose",
    title: "AI-generated style",
    description: "Corporate AI-like prose — expect higher AI share.",
    text: AI_PROSE,
  },
  {
    id: "mixed-prose",
    title: "Mixed human + AI",
    description: "Thoreau paragraph plus AI paragraph — expect Mixed.",
    text: MIXED_PROSE,
  },
  {
    id: "short-prose",
    title: "Short excerpt",
    description: "Fewer than fifty words — expect Not applicable.",
    text: SHORT,
  },
]

export function fixtureById(id: FixtureId): Fixture {
  const row = FIXTURES.find((f) => f.id === id)
  if (!row) throw new Error(`Unknown fixture ${id}`)
  return row
}