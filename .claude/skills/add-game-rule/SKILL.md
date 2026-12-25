---

name: add-game-rule
description: Add or change a rule of the game, such as scoring, movement, threads, stars, shadows, difficulty or winning and losing. The rule goes into shared/ and starts with a failing test.
argument-hint: <the rule in one sentence>
---

# Add the game rule: $ARGUMENTS

Rules live in `shared/`, so that the server, the bots and the tests all use the same code. They are pure: no clock, no `Math.random()`, no Node modules, no DOM and no Colyseus.

1. Write the rule in one sentence with its edge cases: exactly at the limit, with nobody, with everybody, and together with the rules that exist.
2. Find the file that owns it:

   | The rule is about                        | File                   |
   | ---------------------------------------- | ---------------------- |
   | Moving a light                           | `shared/movement.ts`   |
   | Connecting, snapping and cutting threads | `shared/threads.ts`    |
   | Falling stars                            | `shared/stars.ts`      |
   | Catching and trapping stars              | `shared/catching.ts`   |
   | Shadows, brightness and relighting       | `shared/shadows.ts`    |
   | Patches, levels and holes                | `shared/painting.ts`   |
   | Winning and losing                       | `shared/outcome.ts`    |
   | Easy, medium, hard and later levels      | `shared/difficulty.ts` |
   | How bots decide                          | `shared/bot.ts`        |

   A new kind of rule gets its own file and is called from `step()` in `shared/step.ts`. The order there matters.

3. **Write the test first**, next to the file. Build a state with `roundWith()` from `shared/testing.ts`, run one step or a few, and check the state and its events. Run it with `npx vitest run shared/<file>.test.ts` and **see it fail for the right reason**.
4. Put every number into `shared/config.ts` with a comment that says what it means. Then write the smallest code that makes the test pass.
5. Randomness only comes from `random(state)` or `between(state, low, high)`, so that a seed always gives the same round.
6. When the state gets a new field, set it in `createState()`, and decide whether `returnToLobby()` keeps it. The server sends the whole state 30 times per second, so keep it small.
7. Players have to see the rule. Add an event in `shared/state.ts` when something happens, and show it in `client/effects.ts` or `client/renderer.ts`.
8. Check the balance: the simulated rounds in `shared/outcome.test.ts`, `shared/difficulty.test.ts` and `shared/bot.test.ts` have to stay green. If one fails, the rule changed how hard the game is. Say so, and do not loosen the test.
9. Take your code out for a moment and run the test again. When it still passes, it does not test the rule.
10. Run `npm run check`, then go on with the `open-pr` skill.
