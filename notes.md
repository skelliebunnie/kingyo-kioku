# Running the importtatoeba.js script
(or anything else that requires .env stuff). The .env file is in the root `server` folder, so all scripts must be run from there. That means the scripts are run like this:
`node src\scripts\importtatoeba.js` (add `--reset` if you've already run this import script).

# Add Sentences
Leaving all manually added sentences even after running for historical purposes. New runs will ignore already added entries.

Last run was:
- 2026/11/08 with 7 entries, starting with あくる日 and ending with うまく行く

## Consider
Letting users request certain words, maybe even submit their own words + example sentences *for review*? I don't think I want to let users just arbitrarily add sentences or words for security and just general maintenance, but offering a way to suggest words/sentences would be helpful and encourage community I think. For example I myself just came across the word 伝言板・でんごんばん which is missing (possibly because it doesn't have a sentence associated - it might be in the list of words).