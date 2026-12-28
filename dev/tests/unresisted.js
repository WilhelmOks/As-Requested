// For the tests of power and of what is made with it: nobody resists the AI there, so that everything
// goes at its full speed however many fields it has. What resistance does is tested in containment.test.js.

import { containment } from '../js/data/containment.js';

for (const people of Object.keys(containment.byPeople)) containment.byPeople[people] = 0;
