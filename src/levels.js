/* ==========================================================
   Halcyon Thermopile — Level Definitions (960 × 600, 16:10)
   ========================================================== */

(function () {
  "use strict";

  const W = 960;
  const H = 600;
  const T = 28; // Outer rock wall thickness

  function outerWalls() {
    return [
      { x: 0, y: 0, w: W, h: T },
      { x: 0, y: H - T, w: W, h: T },
      { x: 0, y: 0, w: T, h: H },
      { x: W - T, y: 0, w: T, h: H }
    ];
  }

  const LEVEL_DATA = [
    {
      id: 1,
      name: "Sheltered Cove Tidepools",
      difficulty: "Easy",
      width: W,
      height: H,
      timeLimit: 120,
      phaseDuration: 8,
      playerStart: { x: 110, y: 300 },
      hint: "Harvest cooling embers, charge the Hot & Cold thermopile nodes, trigger 2 surges to open the door, then reach the exit.",
      walls: [
        ...outerWalls(),
        // Inner rock walls framing the sheltered cove and door channel
        { x: 250, y: 120, w: 46, h: 120 },
        { x: 250, y: 360, w: 46, h: 120 },
        { x: 470, y: 28, w: 44, h: 170 },
        { x: 470, y: 402, w: 44, h: 170 },
        { x: 675, y: 28, w: 42, h: 205 },
        { x: 675, y: 367, w: 42, h: 205 }
      ],
      embers: [
        { id: "e1", x: 185, y: 190, heat: 100, respawn: true },
        { id: "e2", x: 185, y: 410, heat: 100, respawn: true }
      ],
      thermopiles: [
        {
          id: "tp1",
          surgesRequired: 2,
          hotNode: { id: "tp1-hot", x: 380, y: 175, radius: 28, label: "HOT" },
          coldNode: { id: "tp1-cold", x: 380, y: 425, radius: 28, label: "COLD" }
        }
      ],
      doors: [
        {
          id: "d1",
          order: 1,
          x: 682,
          y: 233,
          w: 28,
          h: 134,
          surgesRequired: 2,
          powered: 0,
          open: false
        }
      ],
      eddies: [],
      exit: { x: 855, y: 300, radius: 34 }
    },
    {
      id: 2,
      name: "Moon Tide Surge",
      difficulty: "Easy+",
      width: W,
      height: H,
      timeLimit: 95,
      phaseDuration: 6.5,
      playerStart: { x: 96, y: 300 },
      hint: "95s Moon-Tide! Dodge 3 patrolling eddies, charge both thermopiles, and open Door 1 then Door 2 in order.",
      walls: [
        ...outerWalls(),
        // Inner rock walls dividing the surge chamber into ordered gate lanes
        { x: 215, y: 28, w: 38, h: 150 },
        { x: 215, y: 422, w: 38, h: 150 },
        { x: 455, y: 28, w: 38, h: 195 },
        { x: 455, y: 377, w: 38, h: 195 },
        { x: 705, y: 28, w: 38, h: 195 },
        { x: 705, y: 377, w: 38, h: 195 }
      ],
      embers: [
        { id: "e1", x: 150, y: 150, heat: 100, respawn: true },
        { id: "e2", x: 150, y: 450, heat: 100, respawn: true },
        { id: "e3", x: 560, y: 135, heat: 100, respawn: true },
        { id: "e4", x: 560, y: 465, heat: 100, respawn: true }
      ],
      thermopiles: [
        {
          id: "tp1",
          surgesRequired: 1,
          hotNode: { id: "tp1-hot", x: 345, y: 155, radius: 26, label: "HOT 1" },
          coldNode: { id: "tp1-cold", x: 345, y: 445, radius: 26, label: "COLD 1" }
        },
        {
          id: "tp2",
          surgesRequired: 1,
          hotNode: { id: "tp2-hot", x: 615, y: 215, radius: 26, label: "HOT 2" },
          coldNode: { id: "tp2-cold", x: 615, y: 385, radius: 26, label: "COLD 2" }
        }
      ],
      doors: [
        {
          id: "d1",
          order: 1,
          x: 460,
          y: 223,
          w: 28,
          h: 154,
          surgesRequired: 1,
          powered: 0,
          open: false
        },
        {
          id: "d2",
          order: 2,
          x: 710,
          y: 223,
          w: 28,
          h: 154,
          surgesRequired: 1,
          powered: 0,
          open: false
        }
      ],
      eddies: [
        {
          id: "ed1",
          x: 345,
          y: 240,
          radius: 30,
          speed: 95,
          path: [
            { x: 345, y: 215 },
            { x: 345, y: 385 }
          ]
        },
        {
          id: "ed2",
          x: 560,
          y: 300,
          radius: 32,
          speed: 110,
          path: [
            { x: 525, y: 170 },
            { x: 655, y: 430 }
          ]
        },
        {
          id: "ed3",
          x: 790,
          y: 180,
          radius: 28,
          speed: 105,
          path: [
            { x: 785, y: 150 },
            { x: 785, y: 450 }
          ]
        }
      ],
      exit: { x: 875, y: 300, radius: 34 }
    }
  ];

  window.Halcyon = window.Halcyon || {};
  window.Halcyon.LEVEL_DATA = LEVEL_DATA;
})();
