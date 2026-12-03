export interface GridPoint {
  x: number;
  y: number;
}

export interface DoorWarp {
  tx: number;
  ty: number;
}

const DIRS: GridPoint[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

export function findGridPath(
  width: number,
  height: number,
  isBlocked: (x: number, y: number) => boolean,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  maxExpansions = 700,
): GridPoint[] {
  if (startX === goalX && startY === goalY) return [];
  if (goalX < 0 || goalY < 0 || goalX >= width || goalY >= height) return [];

  let targetX = goalX;
  let targetY = goalY;

  if (isBlocked(targetX, targetY)) {
    let bestNeighbor: GridPoint | null = null;
    let bestDist = Infinity;
    for (const d of DIRS) {
      const nx = targetX + d.x;
      const ny = targetY + d.y;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && !isBlocked(nx, ny)) {
        const dist = Math.abs(nx - startX) + Math.abs(ny - startY);
        if (dist < bestDist) {
          bestDist = dist;
          bestNeighbor = { x: nx, y: ny };
        }
      }
    }
    if (!bestNeighbor) return [];
    targetX = bestNeighbor.x;
    targetY = bestNeighbor.y;
  }

  const keyOf = (x: number, y: number) => y * width + x;
  const startKey = keyOf(startX, startY);
  const goalKey = keyOf(targetX, targetY);

  const open: Array<{ x: number; y: number; key: number; g: number; f: number }> = [
    {
      x: startX,
      y: startY,
      key: startKey,
      g: 0,
      f: Math.abs(targetX - startX) + Math.abs(targetY - startY),
    },
  ];
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>();
  const closed = new Set<number>();

  gScore.set(startKey, 0);

  let closestKey = startKey;
  let closestH = Math.abs(targetX - startX) + Math.abs(targetY - startY);
  let expansions = 0;

  while (open.length > 0 && expansions < maxExpansions) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open[bestIdx];
    open.splice(bestIdx, 1);

    if (current.key === goalKey) {
      return reconstructPath(current.key, startKey, width, cameFrom);
    }

    closed.add(current.key);
    expansions += 1;

    const hCurr = Math.abs(targetX - current.x) + Math.abs(targetY - current.y);
    if (hCurr < closestH) {
      closestH = hCurr;
      closestKey = current.key;
    }

    for (const d of DIRS) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nKey = keyOf(nx, ny);
      if (closed.has(nKey)) continue;
      if (nKey !== goalKey && isBlocked(nx, ny)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(nKey);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(nKey, current.key);
        gScore.set(nKey, tentativeG);
        const h = Math.abs(targetX - nx) + Math.abs(targetY - ny);
        const existing = open.find((n) => n.key === nKey);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ x: nx, y: ny, key: nKey, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  if (closestKey !== startKey) {
    return reconstructPath(closestKey, startKey, width, cameFrom);
  }
  return [];
}

/**
 * Global BFS across the entire BrowserQuest world (including dungeon/cave door warps).
 * Returns the walkable step sequence from (startX, startY) up to either the first door tile
 * on the shortest route or directly to the goal if no door transition is needed.
 */
export function findPathAcrossWorldWithDoors(
  width: number,
  height: number,
  isBlocked: (x: number, y: number) => boolean,
  doorMap: Map<number, DoorWarp>,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  maxGoalDist = 1,
): GridPoint[] {
  if (Math.abs(startX - goalX) + Math.abs(startY - goalY) <= maxGoalDist) return [];
  if (goalX < 0 || goalY < 0 || goalX >= width || goalY >= height) return [];

  const total = width * height;
  const startIdx = startY * width + startX;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  // If edge curr -> next went through doorTileIdx, record doorTileIdx
  const viaDoorTile = new Int32Array(total).fill(-1);

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = startIdx;
  visited[startIdx] = 1;

  let reachedIdx = -1;

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = Math.floor(cur / width);

    if (Math.abs(cx - goalX) + Math.abs(cy - goalY) <= maxGoalDist) {
      reachedIdx = cur;
      break;
    }

    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (isBlocked(nx, ny)) continue;

      const door = doorMap.get(ni);
      if (door) {
        const destIdx = door.ty * width + door.tx;
        if (destIdx >= 0 && destIdx < total && !visited[destIdx]) {
          visited[destIdx] = 1;
          parent[destIdx] = cur;
          viaDoorTile[destIdx] = ni;
          queue[tail++] = destIdx;
        }
      } else if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = cur;
        queue[tail++] = ni;
      }
    }
  }

  if (reachedIdx === -1) return [];

  // Walk backwards from reachedIdx to startIdx; stop at the earliest door segment
  const segments: GridPoint[] = [];
  let curr = reachedIdx;
  while (curr !== startIdx && curr !== -1) {
    const doorTile = viaDoorTile[curr];
    if (doorTile !== -1) {
      // Reset segment so we keep ONLY the segment before & including the first door!
      segments.length = 0;
      segments.push({ x: doorTile % width, y: Math.floor(doorTile / width) });
    } else {
      segments.push({ x: curr % width, y: Math.floor(curr / width) });
    }
    curr = parent[curr];
  }
  segments.reverse();
  return segments;
}

function reconstructPath(
  endKey: number,
  startKey: number,
  width: number,
  cameFrom: Map<number, number>,
): GridPoint[] {
  const path: GridPoint[] = [];
  let curr = endKey;
  while (curr !== startKey) {
    const x = curr % width;
    const y = Math.floor(curr / width);
    path.push({ x, y });
    const prev = cameFrom.get(curr);
    if (prev === undefined) break;
    curr = prev;
  }
  path.reverse();
  return path;
}
