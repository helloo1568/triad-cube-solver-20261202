# Triad Cube Solver

An offline 3×3×3 solver for the [make.fun Rubik's Cube solver bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129). It builds its move and pattern tables from sticker geometry, obtains a solution with a two-phase search, then searches alternate axes and inverse states for shorter solutions. Search budgets count visited nodes, not time.

Run with Node.js 22.18 or later. The entry reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`. For local use, point `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` to test directories. No dependencies or network access.

## Validation

The official kit's public practice scorer accepted all ten solutions and reproduced the exact output in two runs on Node 22.23.4. Practice score: **738,336 / 1,000,000**. On three separately generated 16–18-turn test sets, Triad scored 810,084, 828,741 and 828,424, versus 581,175, 587,396 and 610,791 for the kit's house solver. These are development tests, not the final draw.

The algorithm uses [Herbert Kociemba's two-phase search](https://www.kociemba.org/math/twophase.htm). This implementation derives all tables at runtime from the sticker geometry and does not ship known solutions.
