// Meeting participants (AI personas) and predefined meeting topics.
import { Persona, Topic } from '../core/models';

export const PERSONAS: Record<string, Persona> = {
  emma: {
    id: 'emma', name: 'Laura Bennett', role: 'Team Manager', gender: 'female',
    personality: 'warm, organised and encouraging; likes clear plans',
    aiVoice: 'hannah',
  },
  james: {
    id: 'james', name: 'James Miller', role: 'Colleague, Project Coordinator', gender: 'male',
    personality: 'relaxed, friendly and a bit funny; likes sport and coffee',
    aiVoice: 'troy',
  },
  sofia: {
    id: 'sofia', name: 'Sofia Martinez', role: 'Client, Operations Lead', gender: 'female',
    personality: 'polite but direct; cares about deadlines and quality',
    aiVoice: 'diana',
  },
  michael: {
    id: 'michael', name: 'Michael Brown', role: 'HR Manager', gender: 'male',
    personality: 'calm, professional and patient; asks follow-up questions',
    aiVoice: 'daniel',
  },
};

export const TOPICS: Topic[] = [
  {
    id: 'first-day', icon: '👋', title: 'First day at a new company', level: 'A2',
    persona: 'emma',
    scenario: 'It is the user\'s first day at a new company. Laura is their new manager. She welcomes them, introduces the team and the office, and asks about their background and expectations.',
    agenda: ['Introductions', 'Your background and experience', 'How the team works', 'Questions about the first week'],
    phrases: ['Nice to meet you.', 'I have worked as … for … years.', 'Could you tell me more about …?'],
  },
  {
    id: 'weekly-checkin', icon: '📅', title: 'Weekly team check-in', level: 'A2–B1',
    persona: 'james',
    scenario: 'A short weekly check-in with a colleague. They talk about what the user did last week, what they plan to do this week and if there are any problems.',
    agenda: ['What did you do last week?', 'Plans for this week', 'Any problems or blockers?'],
    phrases: ['Last week I worked on …', 'This week I am going to …', 'I need some help with …'],
  },
  {
    id: 'small-talk', icon: '☕', title: 'Small talk before the meeting', level: 'A2',
    persona: 'james',
    scenario: 'The meeting has not started yet; others are late. James makes small talk with the user: weekend, hobbies, weather, food, travel.',
    agenda: ['How was your weekend?', 'Hobbies and free time', 'Plans for the holidays'],
    phrases: ['It was great, thanks!', 'In my free time I like to …', 'What about you?'],
  },
  {
    id: 'team-event', icon: '🎉', title: 'Planning a team-building event', level: 'B1',
    persona: 'emma',
    scenario: 'The team has a small budget for a team-building day. Laura and the user plan it together: when, where, what activities, food and budget.',
    agenda: ['Date and place', 'Activities', 'Food and drinks', 'Budget and next steps'],
    phrases: ['How about …?', 'I suggest that we …', 'That sounds good, but …'],
  },
  {
    id: 'job-interview', icon: '💼', title: 'Job interview (friendly)', level: 'B1',
    persona: 'michael',
    scenario: 'A friendly job interview for a position the user chooses at the start (ask them which job). Michael from HR asks typical interview questions, one at a time.',
    agenda: ['Tell me about yourself', 'Experience and skills', 'Strengths and weaknesses', 'Your questions for us'],
    phrases: ['I am good at …', 'In my last job I was responsible for …', 'One of my strengths is …'],
  },
  {
    id: 'customer-problem', icon: '📦', title: 'Customer call: late delivery', level: 'B1',
    persona: 'sofia',
    scenario: 'Sofia is a client. Her order is late and she is not happy. The user works in customer support and must apologise, find out the details and offer a solution.',
    agenda: ['What is the problem?', 'Order details', 'Solution and new date', 'Follow-up'],
    phrases: ['I am sorry to hear that.', 'Could you give me your order number?', 'We can offer you …'],
  },
  {
    id: 'project-update', icon: '📊', title: 'Project status update', level: 'B1',
    persona: 'sofia',
    scenario: 'The user is giving a client (Sofia) a status update on a project of their choice (ask what the project is). Sofia asks about progress, risks and the deadline.',
    agenda: ['What is done', 'What is in progress', 'Risks and problems', 'Deadline and next meeting'],
    phrases: ['We have already finished …', 'We are currently working on …', 'There is a small risk that …'],
  },
  {
    id: 'office-problem', icon: '🛠️', title: 'Solving an office problem', level: 'A2–B1',
    persona: 'emma',
    scenario: 'There is a problem in the office: it is too noisy and the internet is slow. Laura asks the user to describe the problem and together they think of solutions.',
    agenda: ['Describe the problem', 'How it affects work', 'Possible solutions', 'Who does what'],
    phrases: ['The main problem is …', 'It is difficult to … because …', 'Maybe we could …'],
  },
  {
    id: 'feedback', icon: '⭐', title: 'Feedback meeting with your manager', level: 'B1',
    persona: 'michael',
    scenario: 'A friendly mid-year feedback meeting. Michael asks the user what went well, what was difficult, and what they want to learn next. He gives positive feedback and one suggestion.',
    agenda: ['What went well', 'What was difficult', 'Goals for next months', 'Training and support'],
    phrases: ['I am proud of …', 'It was challenging when …', 'I would like to learn …'],
  },
  {
    id: 'business-trip', icon: '✈️', title: 'Planning a business trip', level: 'A2–B1',
    persona: 'james',
    scenario: 'The user and James are going to a conference in London next month. They plan flights, hotel, schedule and what they want to see in their free time.',
    agenda: ['Dates and flights', 'Hotel', 'Conference schedule', 'Free time in the city'],
    phrases: ['Which flight is better?', 'I prefer to …', 'We should book … soon.'],
  },
];

export const DURATIONS = [5, 10, 15, 20];
