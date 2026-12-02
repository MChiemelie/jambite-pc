export const subjects = ['Use of English', 'Mathematics', 'Commerce', 'Accounting', 'Biology', 'Physics', 'Chemistry', 'Lit. In English', 'Government', 'Christian Rel. Know.', 'Geography', 'Economics', 'Islamic Rel. Know.', 'Civic Education', 'History'];

export const subjectMap: Record<string, string> = {
  'Use of English': 'english',
  Mathematics: 'mathematics',
  Commerce: 'commerce',
  Accounting: 'accounting',
  Biology: 'biology',
  Physics: 'physics',
  Chemistry: 'chemistry',
  'Lit. In English': 'englishlit',
  Government: 'government',
  'Christian Rel. Know.': 'crk',
  Geography: 'geography',
  Economics: 'economics',
  'Islamic Rel. Know.': 'irk',
  'Civic Education': 'civiledu',
  History: 'history'
};

export const subjectPathMap: Record<string, string> = {
  english: 'Use of English',
  mathematics: 'Mathematics',
  commerce: 'Commerce',
  accounting: 'Accounting',
  biology: 'Biology',
  physics: 'Physics',
  chemistry: 'Chemistry',
  englishlit: 'Lit. In English',
  government: 'Government',
  crk: 'Christian Rel. Know.',
  geography: 'Geography',
  economics: 'Economics',
  irk: 'Islamic Rel. Know.',
  civiledu: 'Civic Education',
  history: 'History'
};

export const ENGLISH = subjects[0];
export const DURATIONS = [120, 105, 90, 75, 60, 45, 30];