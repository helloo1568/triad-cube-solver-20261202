# Triad Cube Solver

An offline 3×3×3 solver for the [make.fun Rubik's Cube solver bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129). It builds its move and pattern tables from sticker geometry, obtains a solution with a two-phase search, then searches alternate axes, inverse states and reverse-side premoves for shorter solutions. Search budgets count visited nodes, not time.

Run with Node.js 22.18 or later. The entry reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`. For local use, point `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` to test directories. No dependencies or network access.

## Validation

The official kit's public practice scorer accepted all ten solutions and reproduced the exact output in two runs on Node 22.23.4. Practice score: **761,682 / 1,000,000**.

Six independently generated ten-cube development sets, each using 16–18 random face turns, were replayed with the kit's cube implementation. The improved search solved all 60. Compared with the first submitted version it improved four sets, tied two, and lost none; mean score rose from 817,876 to 827,305. These are development tests, not the final draw.

The algorithm uses [Herbert Kociemba's two-phase search](https://www.kociemba.org/math/twophase.htm). This implementation derives all tables at runtime from the sticker geometry and does not ship known solutions.
