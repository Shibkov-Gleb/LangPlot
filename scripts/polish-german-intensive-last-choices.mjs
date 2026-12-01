import { read, write } from './german-intensive-data.mjs';
// Retain the useful rent/let contrast, replacing only the not-yet-introduced buy.
const path = 'content/editorial/de-a1-v4/practice-overrides.json', rows = read(path);
rows['de.a1.x27.vermieten'].wrong = ['mieten', 'wohnen']; write(path, rows);
