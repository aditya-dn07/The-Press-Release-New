// Demo releases (PRD 8 item 6, TRD 13). Every one is fictional and says so in its own text.
// The first three are copied from the earlier project's sample releases; the other nine were
// written in the same style for Phase 1 so there are at least 12. Bodies use a small Markdown-like
// format ("## " headings, "- " list items, "> " quotes, blank lines between paragraphs) that
// seed-demo.ts converts to Tiptap JSON and saves through the normal body renderer.
//
// Cover images are served by the frontend from /assets/demo/ (copied from the earlier project).

export type DemoRelease = {
  slug: string;
  title: string;
  summary: string;
  organisation: string;
  industry: string; // industry slug (seed-data/taxonomy.ts)
  region: string; // region slug
  city?: string;
  image?: { path: string; alt: string };
  featured?: boolean;
  daysAgo: number; // publication date relative to the seed run
  body: string;
};

const ABOUT_EXAMPLE = (what: string) =>
  `## About this example\n\nThis is fictional sample content created to show how ${what} looks on The Press Release. The organisation and activities described are illustrative, not real, and no contact details are provided.`;

export const demoReleases: DemoRelease[] = [
  // ── From the earlier project's sample releases ──────────────────────────────────────────────
  {
    slug: "new-software-concept-brings-everyday-business-tasks-into-one-workspace",
    title: "New software concept brings everyday business tasks into one workspace",
    summary:
      "A fictional product announcement showing how a small team could introduce a practical tool for managing projects, invoices and customer updates.",
    organisation: "Fictional Software Studio",
    industry: "technology-and-software",
    region: "auckland",
    city: "Auckland",
    image: {
      path: "/assets/demo/saas-funding.jpg",
      alt: "Illustrative office scene with a team discussing business software",
    },
    featured: true,
    daysAgo: 1,
    body: `This fictional announcement introduces a software concept designed around the everyday administration of a small business. It is an example of a product press release, not a real launch or an offer to purchase software.

## A simpler view of daily work

The proposed workspace brings project notes, invoice reminders and customer updates into a single overview. In this example, its purpose is to help a small team see what needs attention without moving between several disconnected lists.

The concept focuses on a few ordinary questions: which jobs are active, which customer conversations need a reply, and which administrative tasks are still outstanding. A shared activity view would make those questions easier to discuss during a short team meeting.

## Starting with a focused pilot

Rather than promising to solve every business problem, the fictional studio proposes a small pilot. Participants would try the concept with a limited workflow, identify confusing steps and suggest improvements before any wider release.

The sample does not claim time savings, revenue growth or integrations that have not been demonstrated. A real announcement would need to explain availability, pricing, data handling and support arrangements using confirmed information.

## What a useful launch announcement includes

A clear product release describes who the product is for, what it does and what readers can do next. Screenshots or an approved demonstration can help explain the experience, while precise feature descriptions make the announcement easier to assess.

For a real launch, the final release should also identify an authorised media contact and link to verified product information. No contact details or registration links are provided here because the organisation and product are fictional.

## About this example

This sample was created to demonstrate a technology announcement on The Press Release. The organisation, product and activities described above are illustrative. The image is sample artwork and is not evidence of a real company or event.`,
  },
  {
    slug: "packaging-pilot-explores-a-return-and-reuse-approach-for-local-deliveries",
    title: "Packaging pilot explores a return-and-reuse approach for local deliveries",
    summary:
      "An illustrative business announcement about testing reusable delivery packaging, collecting feedback and measuring results before making environmental claims.",
    organisation: "Fictional Packaging Business",
    industry: "manufacturing",
    region: "canterbury",
    city: "Christchurch",
    image: {
      path: "/assets/demo/sustainable-packaging.jpg",
      alt: "Illustrative delivery boxes stacked on a warehouse pallet",
    },
    featured: true,
    daysAgo: 3,
    body: `A fictional packaging business is exploring a small return-and-reuse pilot for local deliveries. This sample shows how an organisation could describe an early trial without presenting unverified environmental benefits as established results.

## Testing the full return journey

In this example, the pilot considers more than the delivery container itself. It also examines how customers would return packaging, how items would be inspected, and what cleaning or replacement steps would be needed before the next use.

The aim is to learn whether the proposed process is practical for both the business and its customers. A successful demonstration would need a clear return process, suitable handling arrangements and packaging that remains fit for its intended use.

## Evidence before claims

The fictional team plans to record how many containers are returned, how often they can be reused and where the process creates extra work. Those observations would help the team decide what to change before considering a larger trial.

This sample makes no claim about carbon savings, recycling performance or waste reduction. A real release should distinguish trial objectives from measured outcomes and explain the evidence behind any environmental statement.

## Listening to customers and delivery teams

Feedback would form a central part of the example pilot. Customers could describe whether instructions are clear, while delivery staff could highlight practical issues with collection, storage and handling.

The fictional business would review that feedback alongside its operational records. If the return process proved inconvenient or unreliable, the next step would be to revise the trial rather than announce a wider rollout prematurely.

## About this example

This is a fictional sample press release. No pilot, product certification or commercial partnership is being announced. A real version would include confirmed dates, participating organisations, an authorised contact and evidence supporting its claims. The accompanying image is illustrative sample artwork.`,
  },
  {
    slug: "grower-learning-programme-puts-practical-observation-at-the-centre-of-field-workshops",
    title: "Grower learning programme puts practical observation at the centre of field workshops",
    summary:
      "A fictional community announcement illustrating a programme of practical workshops, shared observations and responsible discussion of farm information.",
    organisation: "Fictional Growers Network",
    industry: "agriculture-and-forestry",
    region: "waikato",
    city: "Hamilton",
    image: {
      path: "/assets/demo/agri-tech.jpg",
      alt: "Illustrative scene of a grower reviewing field information on a tablet",
    },
    featured: true,
    daysAgo: 5,
    body: `A fictional growers network is outlining a practical learning programme built around field observation and small-group discussion. This sample demonstrates a community announcement; it is not an invitation to a real event.

## Learning from everyday observations

The proposed sessions would give participants a structured way to discuss what they observe in the field. Topics could include keeping useful notes, comparing observations over time and preparing questions for appropriately qualified advisers.

The programme would focus on sharing methods for recording information, rather than prescribing the same approach for every property. Conditions vary, and observations need to be interpreted in their local context.

## Making digital tools approachable

In this example, a workshop could demonstrate how a simple digital record helps organise field notes and photographs. Participants would be able to compare a paper-based workflow with a digital one and discuss which format suits their circumstances.

The fictional programme does not endorse a particular device or service. It makes no promise about yields, resource savings or financial returns. Those outcomes would require evidence and appropriate assessment beyond the scope of this sample announcement.

## Respecting participants and their information

A real programme would need to explain how information is collected and shared. Permission would be needed before using identifiable photographs, publishing a participant's observations or sharing information about a property.

Confirmed event details would also matter: the location, access arrangements, expected duration, registration process and cancellation contact should all be easy to find. Those details are intentionally absent here because no event is taking place.

## About this example

This article is fictional sample content created for The Press Release. The network and programme described above are illustrative, and the image is sample artwork. It should not be treated as professional advice, an event listing or a report of an actual organisation's activities.`,
  },

  // ── Written for Phase 1 in the same style ───────────────────────────────────────────────────
  {
    slug: "research-lab-plans-an-open-day-to-explain-its-work-to-the-public",
    title: "Research lab plans an open day to explain its work to the public",
    summary:
      "A fictional science announcement showing how a research group could invite the public to learn about its work without overstating early findings.",
    organisation: "Fictional Southern Research Lab",
    industry: "science-and-research",
    region: "otago",
    city: "Dunedin",
    image: {
      path: "/assets/demo/biotech-dunedin.jpg",
      alt: "Illustrative laboratory bench with sample trays and equipment",
    },
    daysAgo: 7,
    body: `A fictional research laboratory is planning an open day so that neighbours, students and families can see how scientific work is carried out. This sample shows a science announcement; no event is actually taking place.

## Showing the work, not just the results

In this example, visitors would follow a short route through the laboratory and hear how a question becomes an experiment. Researchers would explain why careful records, repeated tests and peer review matter before any finding is shared widely.

- Short talks from researchers at different stages of their careers
- A demonstration of how samples are labelled and tracked
- Time for questions from visitors of all ages

## Careful language about early findings

The fictional lab would describe its projects as work in progress. A real release should avoid presenting early or unreviewed results as breakthroughs, and should link to published papers where they exist.

> Good science communication explains uncertainty as clearly as it explains progress.

## Practical details a real release would add

Accessibility information, safety rules for visitors, parking and public transport options, and how to register would all belong in a genuine announcement.

${ABOUT_EXAMPLE("a science and research announcement")} The image is sample artwork.`,
  },
  {
    slug: "budgeting-tool-trial-invites-feedback-from-first-time-savers",
    title: "Budgeting tool trial invites feedback from first-time savers",
    summary:
      "A fictional finance announcement about a small trial of a budgeting tool, written to show careful wording around money and personal information.",
    organisation: "Fictional Money Skills Collective",
    industry: "finance-and-insurance",
    region: "wellington",
    city: "Wellington",
    image: {
      path: "/assets/demo/fintech-hero.jpg",
      alt: "Illustrative phone screen showing a simple budgeting chart",
    },
    daysAgo: 9,
    body: `A fictional money skills collective is preparing a small trial of a budgeting tool for people saving for the first time. This sample is a demonstration of a finance announcement and is not financial advice or an offer of any product.

## What the trial would explore

In this example, participants would use a simple planner to set a savings goal, record regular spending and review their progress once a week. The collective wants to learn which parts of the planner are easy to understand and which need clearer explanations.

## Careful wording about money

Finance announcements need particular care. The fictional collective makes no promise that anyone will save a particular amount, and a real release would avoid suggesting outcomes that depend on each person's circumstances.

A genuine announcement would also explain who is running the trial, whether any regulated services are involved, and where people can get independent advice.

## Protecting personal information

Budgeting information is personal. A real trial would need to explain what information is collected, how it is stored, who can see it and how participants can withdraw. Those commitments should be written in plain language and checked before publication.

${ABOUT_EXAMPLE("a finance announcement")} The image is sample artwork.`,
  },
  {
    slug: "city-transport-group-asks-commuters-to-review-a-draft-timetable",
    title: "City transport group asks commuters to review a draft timetable",
    summary:
      "A fictional transport announcement inviting public feedback on a draft bus timetable, showing how to describe a consultation clearly.",
    organisation: "Fictional City Transport Group",
    industry: "transport-and-logistics",
    region: "auckland",
    city: "Auckland",
    image: {
      path: "/assets/demo/auckland-city.png",
      alt: "Illustrative city skyline beside the harbour",
    },
    daysAgo: 11,
    body: `A fictional city transport group is asking commuters to review a draft bus timetable before any changes are confirmed. This sample shows how a consultation announcement can be written; it does not describe a real service change.

## What is being proposed

In this example, the draft timetable adjusts early-morning and evening departures on several routes so that connections line up more closely with train services. Nothing would change until feedback has been considered.

## How people could take part

A real consultation release would explain the ways to respond and the closing date. In this fictional version, the group would offer:

- An online form with a short set of questions
- Printed copies at libraries and service centres
- Two drop-in sessions with staff available to answer questions

## Being clear about what happens next

The fictional group commits to publishing a summary of the feedback it receives and explaining which suggestions were adopted and why. A genuine announcement should give a realistic timeframe and avoid implying that a decision has already been made.

${ABOUT_EXAMPLE("a transport consultation announcement")} The image is sample artwork.`,
  },
  {
    slug: "neighbourhood-cafe-introduces-a-menu-built-around-local-growers",
    title: "Neighbourhood café introduces a menu built around local growers",
    summary:
      "A fictional food and beverage announcement about a seasonal menu, written to show how to credit suppliers and avoid unsupported claims.",
    organisation: "Fictional Harbourside Café",
    industry: "food-and-beverage",
    region: "bay-of-plenty",
    city: "Tauranga",
    daysAgo: 13,
    body: `A fictional neighbourhood café is introducing a seasonal menu built around produce from nearby growers. This sample demonstrates a food and beverage announcement; the café and its suppliers are not real.

## A menu that changes with the season

In this example, the café plans to update its menu every few months as different fruit and vegetables come into season. Each dish would list the grower who supplied its main ingredient, so customers can see where their food comes from.

## Crediting suppliers properly

A real release would ask suppliers for permission before naming them and would describe their role accurately. Phrases such as "locally sourced" should be backed by a clear explanation of what "local" means for the business.

> We want customers to know the people behind their lunch, said the fictional café owner.

## What customers would need to know

Opening hours, accessibility, booking arrangements and allergen information would all belong in a genuine announcement. Any health or environmental claims would need evidence.

${ABOUT_EXAMPLE("a food and beverage announcement")}`,
  },
  {
    slug: "coastal-walkway-project-shares-plans-for-new-visitor-signs",
    title: "Coastal walkway project shares plans for new visitor signs",
    summary:
      "A fictional tourism announcement about new interpretive signs on a coastal walkway, showing how to involve local communities in the story.",
    organisation: "Fictional Coastal Walkway Trust",
    industry: "hospitality-and-tourism",
    region: "northland",
    city: "Whangārei",
    daysAgo: 15,
    body: `A fictional walkway trust is sharing plans for new visitor signs along a coastal track. This sample shows a tourism announcement; the trust, the track and the project are illustrative.

## Telling the story of the place

In this example, the signs would explain the natural features of the coastline, the birds that nest nearby and the history of the area. The trust would work with local iwi, historians and conservation volunteers to make sure the information is accurate and respectful.

## Helping visitors look after the track

The signs would also include practical guidance:

- Where to find water, toilets and shelter
- How to keep dogs under control near nesting areas
- What to do when tides make parts of the track unsafe

## What a real release would confirm

A genuine announcement would give confirmed dates, explain who has approved the wording and the designs, and say how people can share feedback or volunteer.

${ABOUT_EXAMPLE("a tourism announcement")}`,
  },
  {
    slug: "community-sports-club-launches-a-volunteer-coaching-programme",
    title: "Community sports club launches a volunteer coaching programme",
    summary:
      "A fictional sport and recreation announcement about training new volunteer coaches, written to show how to describe safety and support.",
    organisation: "Fictional River City Sports Club",
    industry: "sport-and-recreation",
    region: "manawatu-whanganui",
    city: "Palmerston North",
    daysAgo: 17,
    body: `A fictional community sports club is starting a programme to train new volunteer coaches for its junior teams. This sample shows a sport and recreation announcement; it is not a real recruitment drive.

## Supporting people who want to help

In this example, new coaches would attend a series of short evening sessions covering session planning, encouraging young players and keeping training fun and inclusive. Experienced coaches would act as mentors during the first season.

## Putting safety first

A real programme would explain the club's safety checks, first aid training and policies for working with children. Those commitments should be accurate and easy to find, and parents should know who to contact with concerns.

## Recognising volunteers

The fictional club plans to thank its volunteers at an end-of-season gathering and to share their stories with members. A genuine release would avoid naming volunteers or players without their permission.

${ABOUT_EXAMPLE("a sport and recreation announcement")}`,
  },
  {
    slug: "health-clinic-explains-changes-to-its-weekend-opening-hours",
    title: "Health clinic explains changes to its weekend opening hours",
    summary:
      "A fictional health announcement about new weekend hours, showing how to share practical information without giving medical advice.",
    organisation: "Fictional Bayside Health Clinic",
    industry: "health-and-wellbeing",
    region: "hawkes-bay",
    city: "Napier",
    daysAgo: 19,
    body: `A fictional health clinic is explaining changes to its weekend opening hours. This sample shows a health announcement; it is not a real service notice and does not contain medical advice.

## What would change

In this example, the clinic plans to open on Saturday mornings for booked appointments and to offer a short walk-in session for urgent but non-emergency concerns. Sunday arrangements would stay the same.

## Clear guidance for patients

Health announcements must be careful and practical. A real release would remind people to call emergency services in an emergency, explain how to book, and list any costs. It should avoid language that could be read as a diagnosis or a promise of treatment.

## Why the change is being made

The fictional clinic says patients asked for appointments outside working hours. A genuine announcement would describe how that feedback was gathered and how the clinic will check whether the new hours are working.

${ABOUT_EXAMPLE("a health announcement")}`,
  },
  {
    slug: "regional-arts-festival-opens-a-call-for-volunteer-guides",
    title: "Regional arts festival opens a call for volunteer guides",
    summary:
      "A fictional arts announcement inviting volunteers to guide festival visitors, showing how to describe roles, support and accessibility.",
    organisation: "Fictional Top of the South Arts Festival",
    industry: "arts-culture-and-media",
    region: "nelson",
    city: "Nelson",
    daysAgo: 21,
    body: `A fictional regional arts festival is looking for volunteer guides to welcome visitors to its exhibitions and performances. This sample shows an arts announcement; no real festival or volunteer roles are offered.

## What volunteer guides would do

In this example, guides would help visitors find venues, share information about the artists and make sure everyone can enjoy the programme. Each guide would choose shifts that suit them.

- Greeting visitors and answering questions
- Helping people with access needs find the best routes
- Sharing short introductions to the works on show

## Support for volunteers

The fictional festival would provide a briefing session, a contact person for each shift and refreshments. A real release would explain any age requirements, how volunteer information is handled and how to apply.

## An accessible festival

A genuine announcement would describe step-free access, quiet spaces and any relaxed performances, so that people can plan their visit with confidence.

${ABOUT_EXAMPLE("an arts and culture announcement")}`,
  },
  {
    slug: "community-library-adds-weekly-reading-hours-for-families",
    title: "Community library adds weekly reading hours for families",
    summary:
      "A fictional education announcement about family reading sessions, written to show how to describe a free community programme clearly.",
    organisation: "Fictional Westside Community Library",
    industry: "education",
    region: "national",
    daysAgo: 23,
    body: `A fictional community library is adding weekly reading hours for families with young children. This sample shows an education announcement; the library and the sessions are illustrative.

## A relaxed hour of stories

In this example, each session would include picture books, songs and time for children to choose books to take home. Sessions would be free, and families could come along without booking.

## Making everyone welcome

The fictional library wants the sessions to suit families who speak different languages at home. It plans to include bilingual books and to invite volunteers who can read in te reo Māori and other community languages.

> Reading together is one of the simplest ways to build a love of books, said the fictional children's librarian.

## Details a real release would include

A genuine announcement would give the day and time, the room, accessibility information and a contact for questions. It would also explain how photographs are handled if sessions are recorded.

${ABOUT_EXAMPLE("an education announcement")}`,
  },
];
