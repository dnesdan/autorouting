import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import type { Obstacle, SimpleRouteJson } from "solver-utils"
import { getDebugSvg } from "../../../infinite-grid-ijump-astar/tests/fixtures/get-debug-svg"
import { MultilayerIjump } from "../../MultilayerIjump"

const obstacles: Obstacle[] = [
  {
    type: "rect",
    layers: ["top"],
    center: { x: 2.9980791807174683, y: -0.8353084190748632 },
    width: 2.0567157501354814,
    height: 2.0122604155912995,
    connectedTo: [],
  },
  {
    type: "rect",
    layers: ["top"],
    center: { x: -1.3509786087088287, y: -2.252253226004541 },
    width: 2.0384642095305026,
    height: 1.721009410917759,
    connectedTo: [],
  },
  {
    type: "rect",
    layers: ["top"],
    center: { x: -1.3084158534184098, y: 2.5179965584538877 },
    width: 1.3792894314974546,
    height: 3.926198492757976,
    connectedTo: [],
  },
  {
    type: "rect",
    layers: ["top"],
    center: { x: -1.185844496358186, y: 1.6061072275042534 },
    width: 1.1830897848121822,
    height: 1.492400886490941,
    connectedTo: [],
  },
  {
    type: "rect",
    layers: ["top"],
    center: { x: -0.44057696498930454, y: 0.043759014923125505 },
    width: 1.296907584182918,
    height: 2.637396034784615,
    connectedTo: [],
  },
]

const inputCircuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "board",
    center: { x: 0, y: 0 },
    width: 10,
    height: 10,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  } as any,
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "start_pad",
    pcb_component_id: "start",
    layer: "top",
    shape: "rect",
    x: -4,
    y: 0,
    width: 0.4,
    height: 0.4,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "goal_pad",
    pcb_component_id: "goal",
    layer: "top",
    shape: "rect",
    x: 4,
    y: 0,
    width: 0.4,
    height: 0.4,
  },
  ...obstacles.map(
    (obstacle, i) =>
      ({
        type: "pcb_smtpad",
        pcb_smtpad_id: `obstacle_${i}`,
        pcb_component_id: `obstacle_${i}`,
        layer: obstacle.layers[0],
        shape: "rect",
        x: obstacle.center.x,
        y: obstacle.center.y,
        width: obstacle.width,
        height: obstacle.height,
      }) as const,
  ),
]

test("repro3 multilayer ijump makes a wild jump after reaching the goal column", () => {
  const input: SimpleRouteJson = {
    layerCount: 2,
    minTraceWidth: 0.15,
    bounds: { minX: -5, maxX: 5, minY: -5, maxY: 5 },
    obstacles,
    connections: [
      {
        name: "main",
        pointsToConnect: [
          { x: -4, y: 0, layer: "top", pcb_port_id: "start" },
          { x: 4, y: 0, layer: "top", pcb_port_id: "goal" },
        ],
      },
    ],
  }

  const autorouter = new MultilayerIjump({
    input,
    debug: true,
    VIA_COST: 5,
    MAX_ITERATIONS: 300,
  })

  const solution = autorouter.solveAndMapToTraces()
  const route = solution[0].route

  expect(solution).toHaveLength(1)
  expect(route).toHaveLength(16)

  const firstGoalColumnIndex = route.findIndex(
    (point) => point.route_type === "wire" && point.x === 4,
  )
  const laterBacktrackIndex = route.findIndex(
    (point, index) =>
      index > firstGoalColumnIndex &&
      point.route_type === "wire" &&
      point.x < 2,
  )

  expect(firstGoalColumnIndex).toBeGreaterThan(0)
  expect(laterBacktrackIndex).toBeGreaterThan(firstGoalColumnIndex)

  expect(
    getDebugSvg({
      inputCircuitJson,
      autorouter,
      solution,
      rowHeight: 12,
      colWidth: 13,
      colCount: 5,
    }),
  ).toMatchSvgSnapshot(import.meta.path)
})
