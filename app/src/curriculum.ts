// The set menu: 12 lessons on the CEFR levels the TCF uses.
// A1: words for daily life. A2: first grammar. B1: a speaking task. B2: a writing task.
// Built on the CEFR levels; not official TCF preparation.
import type { Level } from "./auth.ts";

export type Phrase = { fr: string; en: string };
export type Lesson = {
  id: string;
  level: Level;
  title: { en: string; fr: string };
  goal: { en: string; fr: string };
  phrases: Phrase[];
  focus: string;            // what the tutor practises, in English for the model
  starters: { en: string; fr: string }[];  // suggested first questions
};

export const LESSONS: Lesson[] = [
  // ---------- A1: words for daily life ----------
  {
    id: "a1-1", level: "A1",
    title: { en: "Say hello and introduce yourself", fr: "Saluer et se présenter" },
    goal: { en: "Greet people, say your name, and ask how someone is.", fr: "Saluer, dire ton nom et demander comment ça va." },
    phrases: [
      { fr: "Bonjour", en: "Hello / Good morning" }, { fr: "Salut", en: "Hi (casual)" },
      { fr: "Je m'appelle…", en: "My name is…" }, { fr: "Comment ça va ?", en: "How are you?" },
      { fr: "Ça va bien, merci.", en: "I'm fine, thanks." }, { fr: "Enchanté / Enchantée", en: "Nice to meet you" },
      { fr: "Au revoir", en: "Goodbye" }, { fr: "tu / vous", en: "you (casual) / you (polite or several people)" },
    ],
    focus: "greetings, introducing yourself, tu versus vous",
    starters: [{ en: "Quiz me on these words", fr: "Interroge-moi sur ces mots" }, { en: "How do I introduce myself?", fr: "Comment je me présente ?" }],
  },
  {
    id: "a1-2", level: "A1",
    title: { en: "Numbers, days and the time", fr: "Les nombres, les jours et l'heure" },
    goal: { en: "Count to ten, name the days, and ask the time.", fr: "Compter jusqu'à dix, nommer les jours et demander l'heure." },
    phrases: [
      { fr: "un, deux, trois, quatre, cinq", en: "one, two, three, four, five" },
      { fr: "six, sept, huit, neuf, dix", en: "six, seven, eight, nine, ten" },
      { fr: "lundi, mardi, mercredi, jeudi, vendredi", en: "Monday to Friday" },
      { fr: "samedi, dimanche", en: "Saturday, Sunday" },
      { fr: "Quelle heure est-il ?", en: "What time is it?" }, { fr: "Il est trois heures.", en: "It's three o'clock." },
      { fr: "aujourd'hui / demain", en: "today / tomorrow" },
    ],
    focus: "numbers one to ten, days of the week, asking and telling the time",
    starters: [{ en: "Quiz me on the numbers", fr: "Interroge-moi sur les nombres" }, { en: "How do I say the time?", fr: "Comment je dis l'heure ?" }],
  },
  {
    id: "a1-3", level: "A1",
    title: { en: "Family and people", fr: "La famille et les gens" },
    goal: { en: "Talk about your family and introduce someone.", fr: "Parler de ta famille et présenter quelqu'un." },
    phrases: [
      { fr: "la mère / le père", en: "the mother / the father" }, { fr: "la sœur / le frère", en: "the sister / the brother" },
      { fr: "l'enfant", en: "the child" }, { fr: "l'ami / l'amie", en: "the friend (male / female)" },
      { fr: "J'ai deux enfants.", en: "I have two children." }, { fr: "Voici ma sœur.", en: "This is my sister." },
    ],
    focus: "family words, my/your (mon, ma, mes), introducing someone",
    starters: [{ en: "Help me describe my family", fr: "Aide-moi à décrire ma famille" }, { en: "When do I use mon or ma?", fr: "Quand j'utilise mon ou ma ?" }],
  },
  {
    id: "a1-4", level: "A1",
    title: { en: "Food and shopping", fr: "La nourriture et les achats" },
    goal: { en: "Ask for things politely and ask the price.", fr: "Demander poliment et demander le prix." },
    phrases: [
      { fr: "Je voudrais…", en: "I would like…" }, { fr: "Combien ça coûte ?", en: "How much is it?" },
      { fr: "le pain, le lait, l'eau", en: "bread, milk, water" }, { fr: "le dépanneur", en: "the corner store (Québec)" },
      { fr: "C'est tout, merci.", en: "That's all, thanks." },
      { fr: "La facture, s'il vous plaît.", en: "The bill, please. (Québec; in France: l'addition)" },
    ],
    focus: "polite requests with je voudrais, prices, food words, shopping at a dépanneur",
    starters: [{ en: "Let's role-play at the dépanneur", fr: "Jouons une scène au dépanneur" }, { en: "Quiz me on food words", fr: "Interroge-moi sur la nourriture" }],
  },
  {
    id: "a1-5", level: "A1",
    title: { en: "Getting around", fr: "Se déplacer" },
    goal: { en: "Ask where a place is and understand simple directions.", fr: "Demander où est un endroit et comprendre des directions simples." },
    phrases: [
      { fr: "Où est… ?", en: "Where is…?" }, { fr: "à gauche / à droite", en: "on the left / on the right" },
      { fr: "tout droit", en: "straight ahead" }, { fr: "le métro", en: "the subway" },
      { fr: "l'arrêt d'autobus", en: "the bus stop" }, { fr: "C'est loin ?", en: "Is it far?" }, { fr: "près de", en: "near" },
    ],
    focus: "asking for places and understanding directions",
    starters: [{ en: "Ask me for directions", fr: "Demande-moi mon chemin" }, { en: "How do I ask where the metro is?", fr: "Comment je demande où est le métro ?" }],
  },

  // ---------- A2: first grammar ----------
  {
    id: "a2-1", level: "A2",
    title: { en: "Present tense: être, avoir and -er verbs", fr: "Le présent : être, avoir et les verbes en -er" },
    goal: { en: "Use the two most important verbs and regular -er verbs.", fr: "Utiliser les deux verbes les plus importants et les verbes réguliers en -er." },
    phrases: [
      { fr: "je suis, tu es, il/elle est", en: "I am, you are, he/she is" },
      { fr: "nous sommes, vous êtes, ils/elles sont", en: "we are, you are, they are" },
      { fr: "j'ai, tu as, il/elle a", en: "I have, you have, he/she has" },
      { fr: "je parle, tu parles, nous parlons, vous parlez", en: "I speak, you speak, we speak, you speak" },
    ],
    focus: "present tense of être, avoir and regular -er verbs",
    starters: [{ en: "Give me sentences to complete", fr: "Donne-moi des phrases à compléter" }, { en: "Check my sentence: nous parle français", fr: "Corrige ma phrase : nous parle français" }],
  },
  {
    id: "a2-2", level: "A2",
    title: { en: "Asking questions", fr: "Poser des questions" },
    goal: { en: "Ask yes/no questions and questions with where, when and why.", fr: "Poser des questions fermées et avec où, quand et pourquoi." },
    phrases: [
      { fr: "Est-ce que tu parles anglais ?", en: "Do you speak English?" }, { fr: "Tu habites où ?", en: "Where do you live?" },
      { fr: "Quand ?", en: "When?" }, { fr: "Pourquoi ? Parce que…", en: "Why? Because…" },
      { fr: "Qu'est-ce que tu fais ?", en: "What are you doing?" }, { fr: "Combien de… ?", en: "How many / how much…?" },
    ],
    focus: "question forms: est-ce que, question words, parce que",
    starters: [{ en: "Interview me with questions", fr: "Pose-moi des questions" }, { en: "How do I use est-ce que?", fr: "Comment j'utilise est-ce que ?" }],
  },
  {
    id: "a2-3", level: "A2",
    title: { en: "The past: passé composé with avoir", fr: "Le passé composé avec avoir" },
    goal: { en: "Say what you did yesterday.", fr: "Dire ce que tu as fait hier." },
    phrases: [
      { fr: "J'ai mangé.", en: "I ate." }, { fr: "Tu as parlé.", en: "You spoke." },
      { fr: "Nous avons fini.", en: "We finished." }, { fr: "Hier, j'ai travaillé.", en: "Yesterday, I worked." },
      { fr: "manger → mangé, finir → fini, prendre → pris", en: "past participles: ate, finished, took" },
    ],
    focus: "passé composé with avoir and common past participles",
    starters: [{ en: "Ask me about my weekend", fr: "Demande-moi ma fin de semaine" }, { en: "Check my sentence: hier je mange une pomme", fr: "Corrige : hier je mange une pomme" }],
  },
  {
    id: "a2-4", level: "A2",
    title: { en: "Plans: aller + verb", fr: "Les projets : aller + verbe" },
    goal: { en: "Talk about what you are going to do.", fr: "Parler de ce que tu vas faire." },
    phrases: [
      { fr: "Je vais manger.", en: "I'm going to eat." }, { fr: "Tu vas partir.", en: "You're going to leave." },
      { fr: "Nous allons visiter Québec.", en: "We're going to visit Québec City." }, { fr: "Ce soir, je vais étudier.", en: "Tonight, I'm going to study." },
    ],
    focus: "near future with aller plus an infinitive",
    starters: [{ en: "Ask me about my plans", fr: "Demande-moi mes projets" }, { en: "Give me sentences to transform", fr: "Donne-moi des phrases à transformer" }],
  },
  {
    id: "a2-5", level: "A2",
    title: { en: "Saying no, and the little words", fr: "La négation et les petits mots" },
    goal: { en: "Make sentences negative and use du, de la, des.", fr: "Faire des phrases négatives et utiliser du, de la, des." },
    phrases: [
      { fr: "Je ne parle pas espagnol.", en: "I don't speak Spanish." },
      { fr: "Je n'ai pas de voiture.", en: "I don't have a car. (de after a negative)" },
      { fr: "du pain, de la soupe, des pommes", en: "some bread, some soup, some apples" },
      { fr: "Je ne mange jamais de viande.", en: "I never eat meat." },
    ],
    focus: "ne… pas, ne… jamais, partitive articles and de after a negative",
    starters: [{ en: "Give me sentences to make negative", fr: "Donne-moi des phrases à mettre au négatif" }, { en: "Why is it 'pas de' and not 'pas du'?", fr: "Pourquoi « pas de » et pas « pas du » ?" }],
  },

  // ---------- B1: speaking ----------
  {
    id: "b1-1", level: "B1",
    title: { en: "Speaking: tell a past experience", fr: "Oral : raconter une expérience" },
    goal: { en: "Tell a short story about your past, like the TCF speaking task.", fr: "Raconter une courte histoire passée, comme à l'épreuve orale du TCF." },
    phrases: [
      { fr: "Quand j'étais petit(e), j'habitais à…", en: "When I was little, I lived in… (imparfait: background)" },
      { fr: "Un jour, j'ai rencontré…", en: "One day, I met… (passé composé: an event)" },
      { fr: "d'abord, ensuite, puis, finalement", en: "first, next, then, finally" },
    ],
    focus: "telling a past story: imparfait for background, passé composé for events, linking words. The student types what they would say aloud; correct it and suggest a more natural version.",
    starters: [{ en: "Give me a TCF-style speaking topic", fr: "Donne-moi un sujet d'oral comme au TCF" }, { en: "Correct my story about my first day in Québec", fr: "Corrige mon histoire sur mon premier jour au Québec" }],
  },

  // ---------- B2: writing ----------
  {
    id: "b2-1", level: "B2",
    title: { en: "Writing: give and defend an opinion", fr: "Écrit : donner et défendre une opinion" },
    goal: { en: "Write a short argued text, like the TCF writing task.", fr: "Écrire un court texte argumenté, comme à l'épreuve écrite du TCF." },
    phrases: [
      { fr: "À mon avis, …", en: "In my opinion, …" }, { fr: "Je suis convaincu(e) que…", en: "I'm convinced that…" },
      { fr: "Cependant / En revanche", en: "However / On the other hand" },
      { fr: "Par conséquent", en: "Therefore" }, { fr: "D'une part… d'autre part…", en: "On one hand… on the other hand…" },
    ],
    focus: "an argued opinion text of about 150 words with connectors; correct grammar precisely and comment on structure",
    starters: [{ en: "Give me a TCF-style writing topic", fr: "Donne-moi un sujet d'écrit comme au TCF" }, { en: "Correct my text about remote work", fr: "Corrige mon texte sur le télétravail" }],
  },
];

export function lessonsFor(level: Level): Lesson[] {
  return LESSONS.filter((l) => l.level === level);
}

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
