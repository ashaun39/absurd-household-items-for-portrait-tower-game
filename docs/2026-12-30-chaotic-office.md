# Chaotic Office
A second room, chosen with the Room button on the title screen. Same objects and rules, its own best height. The daily challenge is always in the flat so everyone's result compares.

- Every 5 to 8 seconds the desk rises or sinks 70 units in five lurches. An arrow lights and it beeps 1.2 s before.
- Heights and the ruler are measured from the desk, so a raised desk gives no free score.
- A cat put straight on the desk treads on the button: *Standing meeting*, album entry 13.

**Why lurches:** measured, a smooth desk changed nothing, even when it leaned or stopped crooked, because grip holds everything. Share of untouched piles that lost an object in 25 s: still desk 18-21%, smooth 20%, stopping at 0.2 rad 27%, lurching 37% (about 40 piles each).

**Code notes**
- `S.desk.moves` is the queue. The desk is a fixed body moved with its speed set, so it pushes the pile properly. `speed(b)` is relative to the desk.
- The engine does not turn joints attached to fixed bodies, so `moveDesk` does.
- `PARTNERS` leaves out the desk because it decides the daily order. A test pins two days' orders.

Re-measure: `ROOM=office node tools/players.js 80 '{"jolt":1}' '{"jolt":0.7}'`
