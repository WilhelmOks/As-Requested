// For the tests of power and of what is made with it: nobody resists the AI there, so that everything
// goes at its full speed however many fields it has. What resistance does is tested in resistance.test.js.

import { contest } from '../js/data/resistance.js';

for (const people of Object.keys(contest.byPeople)) contest.byPeople[people] = 0;
