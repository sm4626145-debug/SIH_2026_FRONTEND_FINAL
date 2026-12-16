export const assessmentTargetRoles = [
  "Full Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "Data Analyst",
] as const;

export const selfAssessmentQuestions = [
  {
    id: "responsive-ui",
    domain: "Frontend",
    question: "How confidently can you build responsive layouts with HTML and CSS?",
    options: [
      "I am learning the basics",
      "I can follow examples and references",
      "I can build common layouts independently",
      "I can handle complex layouts and help others",
    ],
  },
  {
    id: "programming",
    domain: "Programming",
    question: "How comfortable are you with programming fundamentals?",
    options: [
      "I am just starting",
      "I understand variables, conditions, and loops",
      "I can solve common problems independently",
      "I can explain trade-offs and mentor others",
    ],
  },
  {
    id: "frameworks",
    domain: "Frameworks",
    question: "How much experience do you have with a modern frontend framework?",
    options: [
      "I have not used one yet",
      "I have followed tutorials",
      "I have built projects with one",
      "I have used one in professional or advanced projects",
    ],
  },
  {
    id: "api-development",
    domain: "APIs",
    question: "How comfortable are you designing and using HTTP APIs?",
    options: [
      "I am not familiar with APIs yet",
      "I understand the basic idea",
      "I can build or integrate a basic API",
      "I can design and troubleshoot production APIs",
    ],
  },
  {
    id: "databases",
    domain: "Databases",
    question: "How comfortable are you working with databases?",
    options: [
      "I have not used a database yet",
      "I can read or write basic queries",
      "I can use joins and model related data",
      "I can reason about transactions and query performance",
    ],
  },
  {
    id: "communication",
    domain: "Communication",
    question: "How confidently can you explain your work to someone outside your field?",
    options: [
      "I find this difficult",
      "I can do this with preparation",
      "I can usually explain my work clearly",
      "I can adapt my explanation to different audiences",
    ],
  },
  {
    id: "teamwork",
    domain: "Teamwork",
    question: "How much experience do you have collaborating on shared work?",
    options: [
      "I have only worked independently",
      "I have worked on a few group assignments",
      "I have collaborated on multiple projects",
      "I am comfortable coordinating work and giving feedback",
    ],
  },
  {
    id: "problem-solving",
    domain: "Problem solving",
    question: "When you face an unfamiliar technical problem, what do you usually do?",
    options: [
      "I am not sure how to begin",
      "I try a few approaches, then ask for help",
      "I break it down and research possible solutions",
      "I test approaches systematically and explain my reasoning",
    ],
  },
] as const;

export const knowledgeCheckQuestions = [
  {
    id: "html-navigation",
    skill: "HTML",
    question: "Which HTML element is intended for a group of primary navigation links?",
    options: ["<section>", "<nav>", "<aside>", "<footer>"],
    correctOption: 1,
  },
  {
    id: "css-cross-axis",
    skill: "CSS",
    question: "In a flex row, which property aligns items along the cross axis?",
    options: ["justify-content", "flex-direction", "align-items", "flex-wrap"],
    correctOption: 2,
  },
  {
    id: "javascript-equality",
    skill: "JavaScript",
    question: "Which operator compares two values without converting their types?",
    options: ["==", "=", "===", "!="],
    correctOption: 2,
  },
  {
    id: "react-list-keys",
    skill: "React",
    question: "Why should list items in React have stable keys?",
    options: [
      "To help React identify items between renders",
      "To make the text bold",
      "To prevent all state updates",
      "To send the item to the server",
    ],
    correctOption: 0,
  },
  {
    id: "http-get",
    skill: "HTTP APIs",
    question: "Which HTTP method is conventionally used to retrieve a resource?",
    options: ["POST", "GET", "PATCH", "DELETE"],
    correctOption: 1,
  },
  {
    id: "sql-where",
    skill: "SQL",
    question: "Which SQL clause filters rows before they are returned?",
    options: ["ORDER BY", "WHERE", "GROUP BY", "LIMIT"],
    correctOption: 1,
  },
  {
    id: "sql-left-join",
    skill: "SQL",
    question: "A LEFT JOIN returns which rows from its left-hand table?",
    options: [
      "Only rows with a match",
      "Every row, including those without a right-side match",
      "Only rows without a match",
      "Only the first row",
    ],
    correctOption: 1,
  },
  {
    id: "git-commit",
    skill: "Git",
    question: "What does `git commit` do?",
    options: [
      "Uploads changes to a remote server",
      "Records staged changes in local repository history",
      "Deletes the current branch",
      "Downloads all remote branches",
    ],
    correctOption: 1,
  },
  {
    id: "http-created",
    skill: "HTTP APIs",
    question: "Which HTTP status code commonly indicates that a resource was created?",
    options: ["200", "201", "301", "404"],
    correctOption: 1,
  },
  {
    id: "debugging",
    skill: "Problem solving",
    question: "What is a useful first step when a test fails unexpectedly?",
    options: [
      "Change several unrelated files",
      "Read the failure and reproduce the smallest failing case",
      "Delete the test",
      "Assume the test runner is wrong",
    ],
    correctOption: 1,
  },
] as const;
