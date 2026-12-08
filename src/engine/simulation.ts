import { CAREERS } from '../data/careers';
import { FURNITURE_BY_ID } from '../data/catalog';
import {
  FloatingPopup,
  GameState,
  NeedKey,
  NotificationItem,
  QueuedInteraction,
  Sim,
} from '../types/game';
import { findInteractionSpot, findPath, formatGameTime, getMoodInfo } from './grid';

export interface TickOutput {
  state: GameState;
  popups: FloatingPopup[];
  notifications: NotificationItem[];
  openWardrobeForSimId?: string;
  events: ('cash' | 'success' | 'click')[];
}

const SPEED_GAME_MINUTES_PER_SEC: Record<0 | 1 | 2 | 3, number> = {
  0: 0,
  1: 3.5,
  2: 8.5,
  3: 18,
};

const BASE_DECAY_PER_MIN: Record<NeedKey, number> = {
  hunger: 0.085,
  energy: 0.06,
  hygiene: 0.045,
  bladder: 0.095,
  fun: 0.075,
  social: 0.05,
};

function clampNeed(val: number): number {
  return Math.max(0, Math.min(100, val));
}

function getFacing(dx: number, dy: number): 'SE' | 'SW' | 'NE' | 'NW' {
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx >= 0 ? 'SE' : 'NW';
  }
  return dy >= 0 ? 'SW' : 'NE';
}

export function enqueueInteraction(
  state: GameState,
  simId: string,
  interaction: Omit<QueuedInteraction, 'id'>,
  replaceQueue = false
): GameState {
  const sim = state.sims.find((s) => s.id === simId);
  if (!sim || sim.career.isAtWork) return state;

  const qItem: QueuedInteraction = {
    ...interaction,
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  };

  const sims = state.sims.map((s) => {
    if (s.id !== simId) return s;
    if (replaceQueue) {
      return {
        ...s,
        action: 'idle' as const,
        actionTimer: 0,
        actionDuration: 0,
        targetObjectId: undefined,
        targetSimId: undefined,
        activeInteractionId: undefined,
        path: [],
        queue: [qItem],
      };
    }
    return {
      ...s,
      queue: [...s.queue, qItem].slice(0, 4),
    };
  });

  return { ...state, sims };
}

function pickAutonomousInteraction(state: GameState, sim: Sim): Omit<QueuedInteraction, 'id'> | null {
  const entries = Object.entries(sim.needs) as [NeedKey, number][];
  entries.sort((a, b) => a[1] - b[1]);
  const [lowestNeed, lowestVal] = entries[0];

  if (lowestVal > 64) {
    // Everything is healthy — maybe socialize or pick a hobby if super bored
    if (sim.traits.includes('creative')) {
      const easel = state.furniture.find((f) => f.typeId === 'easel');
      if (easel && findInteractionSpot(state, sim.x, sim.y, easel)) {
        return {
          objectId: easel.id,
          interactionId: 'paint_canvas',
          label: 'Написать картину',
          x: easel.x,
          y: easel.y,
        };
      }
    }
    return null;
  }

  if (lowestNeed === 'social') {
    const other = state.sims.find((s) => s.id !== sim.id && !s.career.isAtWork);
    if (other) {
      const path = findPath(state, sim.x, sim.y, Math.round(other.x), Math.round(other.y));
      if (path.length > 0 || Math.hypot(other.x - sim.x, other.y - sim.y) < 1.8) {
        return {
          targetSimId: other.id,
          interactionId: 'chat_sim',
          label: `Поболтать с ${other.name}`,
          x: Math.round(other.x),
          y: Math.round(other.y),
        };
      }
    }
  }

  // Find furniture that satisfies lowestNeed best
  let bestChoice: {
    furnitureId: string;
    interactionId: string;
    label: string;
    x: number;
    y: number;
    score: number;
  } | null = null;

  for (const f of state.furniture) {
    const cat = FURNITURE_BY_ID[f.typeId];
    if (!cat) continue;
    for (const inter of cat.interactions) {
      if (inter.opensWardrobe) continue;
      if (inter.moneyDelta && inter.moneyDelta < 0 && state.funds + inter.moneyDelta < 0) continue;
      const gain = inter.needDeltas[lowestNeed] ?? 0;
      if (gain <= 0) continue;
      const reach = findInteractionSpot(state, sim.x, sim.y, f);
      if (!reach) continue;
      const distPenalty = reach.path.length * 0.7;
      const score = gain - distPenalty;
      if (!bestChoice || score > bestChoice.score) {
        bestChoice = {
          furnitureId: f.id,
          interactionId: inter.id,
          label: inter.label,
          x: f.x,
          y: f.y,
          score,
        };
      }
    }
  }

  if (!bestChoice) return null;
  return {
    objectId: bestChoice.furnitureId,
    interactionId: bestChoice.interactionId,
    label: bestChoice.label,
    x: bestChoice.x,
    y: bestChoice.y,
  };
}

export function sendSimToWork(state: GameState, simId: string): { state: GameState; notice?: NotificationItem } {
  const sim = state.sims.find((s) => s.id === simId);
  if (!sim || sim.career.id === 'unemployed' || sim.career.isAtWork) {
    return { state };
  }
  const careerDef = CAREERS[sim.career.id];
  const timeLabel = formatGameTime(state.minuteOfDay);

  const sims = state.sims.map((s) =>
    s.id === simId
      ? {
          ...s,
          career: {
            ...s.career,
            isAtWork: true,
            shiftStartedDay: state.day,
          },
          action: 'at_work' as const,
          actionLabel: `На работе (${careerDef.name})`,
          thoughtEmoji: '💼',
          path: [],
          queue: [],
          targetObjectId: undefined,
          targetSimId: undefined,
        }
      : s
  );

  return {
    state: { ...state, sims },
    notice: {
      id: `n_${Date.now()}_${Math.random()}`,
      title: `${sim.name} отправился на работу`,
      message: `${careerDef.name} — смена до ${String(careerDef.endHour).padStart(2, '0')}:00.`,
      tone: 'info',
      timeLabel,
    },
  };
}

export function tickSimulation(state: GameState, dtSeconds: number): TickOutput {
  const popups: FloatingPopup[] = [];
  const notifications: NotificationItem[] = [];
  const events: ('cash' | 'success' | 'click')[] = [];
  let openWardrobeForSimId: string | undefined;

  if (state.speed === 0) {
    return { state, popups, notifications, events };
  }

  const dtGameMinutes = dtSeconds * SPEED_GAME_MINUTES_PER_SEC[state.speed];
  let nextMinute = state.minuteOfDay + dtGameMinutes;
  let nextDay = state.day;
  let nextFunds = state.funds;

  if (nextMinute >= 1440) {
    nextMinute -= 1440;
    nextDay += 1;
  }

  const currentHour = Math.floor(nextMinute / 60);
  const timeLabel = formatGameTime(nextMinute);

  let workingSims = state.sims.map((s) => ({
    ...s,
    needs: { ...s.needs },
    skills: { ...s.skills },
    career: { ...s.career },
    path: [...s.path],
    queue: [...s.queue],
  }));

  for (let i = 0; i < workingSims.length; i++) {
    const sim = workingSims[i];
    sim.animPhase += dtSeconds * (sim.action === 'walking' ? 8.5 : 2.5);

    // 1. Work schedule automation
    if (sim.career.id !== 'unemployed') {
      const cDef = CAREERS[sim.career.id];
      if (
        !sim.career.isAtWork &&
        sim.career.shiftStartedDay < nextDay &&
        currentHour === cDef.startHour
      ) {
        sim.career.isAtWork = true;
        sim.career.shiftStartedDay = nextDay;
        sim.action = 'at_work';
        sim.actionLabel = `На работе (${cDef.name})`;
        sim.thoughtEmoji = '💼';
        sim.path = [];
        sim.queue = [];
        notifications.push({
          id: `n_work_${sim.id}_${nextDay}`,
          title: `${sim.name} ушёл на работу`,
          message: `${cDef.name} (${cDef.levels[sim.career.level - 1]?.title})`,
          tone: 'info',
          timeLabel,
        });
      }

      if (sim.career.isAtWork) {
        // Needs decay gentler while at work
        sim.needs.hunger = clampNeed(sim.needs.hunger - dtGameMinutes * 0.045);
        sim.needs.energy = clampNeed(sim.needs.energy - dtGameMinutes * 0.055);
        sim.needs.hygiene = clampNeed(sim.needs.hygiene - dtGameMinutes * 0.03);
        sim.needs.bladder = clampNeed(sim.needs.bladder - dtGameMinutes * 0.045);
        sim.needs.fun = clampNeed(sim.needs.fun - dtGameMinutes * 0.04);
        sim.needs.social = clampNeed(sim.needs.social + dtGameMinutes * 0.04);

        const workBonus = sim.traits.includes('workaholic') ? 1.35 : 1;
        const moodBonus = getMoodInfo(sim).score >= 60 ? 1.2 : 0.85;
        sim.career.performance = Math.min(
          100,
          sim.career.performance + (dtGameMinutes / 60) * 8.5 * workBonus * moodBonus
        );
        sim.skills[cDef.primarySkill] = Math.min(
          10,
          sim.skills[cDef.primarySkill] + (dtGameMinutes / 60) * 0.14
        );

        // End of shift check
        if (currentHour >= cDef.endHour || sim.career.shiftStartedDay < nextDay) {
          const levelInfo = cDef.levels[sim.career.level - 1] ?? cDef.levels[0];
          const salary = levelInfo.dailyPay;
          nextFunds += salary;
          sim.career.isAtWork = false;
          sim.career.workDaysCompleted += 1;
          sim.action = 'idle';
          sim.actionLabel = 'Вернулся домой';
          sim.thoughtEmoji = '🏠';
          events.push('cash');

          popups.push({
            id: `p_pay_${Date.now()}_${sim.id}`,
            x: sim.x,
            y: sim.y,
            text: `+§${salary}`,
            color: '#10B981',
            createdAt: Date.now(),
          });

          // Check promotion
          const nextLevel = cDef.levels[sim.career.level];
          if (
            nextLevel &&
            sim.career.performance >= 85 &&
            sim.skills[cDef.primarySkill] >= nextLevel.requiredSkillLevel
          ) {
            sim.career.level += 1;
            sim.career.performance = 25;
            const bonus = 150 * sim.career.level;
            nextFunds += bonus;
            events.push('success');
            notifications.push({
              id: `n_promo_${sim.id}_${Date.now()}`,
              title: `Повышение! ${sim.name}`,
              message: `Новая должность: ${nextLevel.title} (§${nextLevel.dailyPay}/день) и премия §${bonus}!`,
              tone: 'success',
              timeLabel,
            });
          } else {
            notifications.push({
              id: `n_sal_${sim.id}_${Date.now()}`,
              title: `${sim.name} вернулся с работы`,
              message: `Заработано §${salary} за смену.`,
              tone: 'success',
              timeLabel,
            });
          }
        }
        continue;
      }
    }

    // 2. Natural need decay when not sleeping/at work
    const neatFactor = sim.traits.includes('neat') ? 0.8 : 1;
    const workaholicEnergy = sim.traits.includes('workaholic') ? 0.85 : 1;
    if (sim.action !== 'sleeping') {
      sim.needs.hunger = clampNeed(sim.needs.hunger - dtGameMinutes * BASE_DECAY_PER_MIN.hunger);
      sim.needs.energy = clampNeed(
        sim.needs.energy - dtGameMinutes * BASE_DECAY_PER_MIN.energy * workaholicEnergy
      );
      sim.needs.hygiene = clampNeed(
        sim.needs.hygiene - dtGameMinutes * BASE_DECAY_PER_MIN.hygiene * neatFactor
      );
      sim.needs.bladder = clampNeed(sim.needs.bladder - dtGameMinutes * BASE_DECAY_PER_MIN.bladder);
      sim.needs.fun = clampNeed(sim.needs.fun - dtGameMinutes * BASE_DECAY_PER_MIN.fun);
      sim.needs.social = clampNeed(sim.needs.social - dtGameMinutes * BASE_DECAY_PER_MIN.social);
    }

    // 3. Process queue if idle
    if (sim.action === 'idle' && sim.path.length === 0) {
      if (sim.queue.length > 0) {
        const nextTask = sim.queue[0];

        if (nextTask.interactionId === 'walk_to') {
          const path = findPath(state, sim.x, sim.y, nextTask.x, nextTask.y);
          if (path.length > 0) {
            sim.path = path;
            sim.action = 'walking';
            sim.actionLabel = nextTask.label;
            sim.thoughtEmoji = '👣';
            sim.queue.shift();
          } else {
            sim.queue.shift();
          }
        } else if (nextTask.targetSimId) {
          const other = workingSims.find((o) => o.id === nextTask.targetSimId);
          if (!other || other.career.isAtWork) {
            sim.queue.shift();
          } else {
            const dist = Math.hypot(other.x - sim.x, other.y - sim.y);
            if (dist <= 1.65) {
              sim.facing = getFacing(other.x - sim.x, other.y - sim.y);
              sim.action = 'chatting';
              sim.actionLabel = `Общается с ${other.name}`;
              sim.actionTimer = 0;
              sim.actionDuration = 35;
              sim.targetSimId = other.id;
              sim.thoughtEmoji = '💬';
              sim.queue.shift();
            } else {
              const path = findPath(state, sim.x, sim.y, Math.round(other.x), Math.round(other.y));
              if (path.length > 0) {
                sim.path = path;
                sim.action = 'walking';
                sim.actionLabel = `Идёт к ${other.name}`;
                sim.thoughtEmoji = '💬';
              } else {
                sim.queue.shift();
              }
            }
          }
        } else if (nextTask.objectId) {
          const obj = state.furniture.find((f) => f.id === nextTask.objectId);
          const cat = obj ? FURNITURE_BY_ID[obj.typeId] : undefined;
          const inter = cat?.interactions.find((it) => it.id === nextTask.interactionId);
          if (!obj || !cat || !inter) {
            sim.queue.shift();
          } else {
            const reach = findInteractionSpot(state, sim.x, sim.y, obj);
            if (!reach) {
              sim.queue.shift();
              notifications.push({
                id: `n_block_${Date.now()}`,
                title: 'Путь перекрыт',
                message: `${sim.name} не может подойти к «${cat.name}».`,
                tone: 'warning',
                timeLabel,
              });
            } else if (reach.path.length === 0) {
              // Arrived! Start interaction
              if (inter.opensWardrobe) {
                openWardrobeForSimId = sim.id;
                sim.queue.shift();
                sim.needs.fun = clampNeed(sim.needs.fun + 10);
              } else {
                if (inter.moneyDelta && inter.moneyDelta < 0) {
                  if (nextFunds + inter.moneyDelta < 0) {
                    sim.queue.shift();
                    notifications.push({
                      id: `n_funds_${Date.now()}`,
                      title: 'Недостаточно средств',
                      message: `Для действия «${inter.label}» нужно §${Math.abs(inter.moneyDelta)}.`,
                      tone: 'warning',
                      timeLabel,
                    });
                    continue;
                  }
                  nextFunds += inter.moneyDelta;
                  popups.push({
                    id: `p_cost_${Date.now()}_${sim.id}`,
                    x: sim.x,
                    y: sim.y,
                    text: `§${inter.moneyDelta}`,
                    color: '#DC2626',
                    createdAt: Date.now(),
                  });
                }

                sim.facing = getFacing(obj.x - sim.x, obj.y - sim.y);
                sim.action = inter.action;
                sim.actionLabel = inter.label;
                sim.actionTimer = 0;
                sim.actionDuration = inter.durationMinutes;
                sim.targetObjectId = obj.id;
                sim.activeInteractionId = inter.id;
                sim.thoughtEmoji = inter.emoji;
                sim.queue.shift();
              }
            } else {
              sim.path = reach.path;
              sim.action = 'walking';
              sim.actionLabel = `Идёт: ${inter.label}`;
              sim.thoughtEmoji = inter.emoji;
            }
          }
        }
      } else if (state.autonomy) {
        sim.actionTimer += dtGameMinutes;
        if (sim.actionTimer >= 7) {
          sim.actionTimer = 0;
          const auto = pickAutonomousInteraction(state, sim);
          if (auto) {
            sim.queue.push({
              ...auto,
              id: `auto_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            });
          }
        }
      }
    }

    // 4. Walking movement
    if (sim.action === 'walking') {
      if (sim.path.length === 0) {
        sim.action = 'idle';
        sim.actionLabel = 'Свободен';
        sim.thoughtEmoji = '';
      } else {
        const nextNode = sim.path[0];
        const dx = nextNode.x - sim.x;
        const dy = nextNode.y - sim.y;
        const dist = Math.hypot(dx, dy);
        const speedMultiplier = state.speed === 3 ? 4.4 : state.speed === 2 ? 3.1 : 2.1;
        const step = dtSeconds * speedMultiplier;

        if (dist <= step) {
          sim.x = nextNode.x;
          sim.y = nextNode.y;
          sim.path.shift();
          if (sim.path.length === 0) {
            sim.action = 'idle';
            sim.actionLabel = 'На месте';
            sim.thoughtEmoji = '';
          }
        } else {
          sim.x += (dx / dist) * step;
          sim.y += (dy / dist) * step;
          sim.facing = getFacing(dx, dy);
        }
      }
      continue;
    }

    // 5. Executing active timed interaction
    if (sim.action !== 'idle') {
      sim.actionTimer += dtGameMinutes;
      const progressRatio = Math.min(1, dtGameMinutes / Math.max(1, sim.actionDuration));

      if (sim.action === 'chatting') {
        const other = workingSims.find((o) => o.id === sim.targetSimId);
        const socialMult = sim.traits.includes('social') ? 1.35 : 1;
        sim.needs.social = clampNeed(sim.needs.social + 38 * progressRatio * socialMult);
        sim.needs.fun = clampNeed(sim.needs.fun + 16 * progressRatio);
        sim.skills.charisma = Math.min(10, sim.skills.charisma + 0.35 * progressRatio * socialMult);
        if (other && !other.career.isAtWork) {
          other.needs.social = clampNeed(other.needs.social + 32 * progressRatio);
          other.needs.fun = clampNeed(other.needs.fun + 12 * progressRatio);
        }
      } else if (sim.targetObjectId && sim.activeInteractionId) {
        const obj = state.furniture.find((f) => f.id === sim.targetObjectId);
        const cat = obj ? FURNITURE_BY_ID[obj.typeId] : undefined;
        const inter = cat?.interactions.find((it) => it.id === sim.activeInteractionId);
        if (inter) {
          for (const [k, delta] of Object.entries(inter.needDeltas) as [NeedKey, number][]) {
            let mult = 1;
            if (k === 'fun' && sim.traits.includes('gamer') && (inter.action === 'gaming' || inter.action === 'watching_tv')) {
              mult = 1.35;
            }
            if (k === 'fun' && sim.traits.includes('foodie') && (inter.action === 'eating' || inter.action === 'cooking')) {
              mult = 1.4;
            }
            if (k === 'hygiene' && sim.traits.includes('neat')) {
              mult = 1.25;
            }
            sim.needs[k] = clampNeed(sim.needs[k] + delta * progressRatio * mult);
          }
          if (inter.skillGain) {
            const skillMult =
              inter.skillGain.skill === 'creativity' && sim.traits.includes('creative')
                ? 1.4
                : inter.skillGain.skill === 'charisma' && sim.traits.includes('social')
                  ? 1.3
                  : 1;
            const prevFloor = Math.floor(sim.skills[inter.skillGain.skill]);
            sim.skills[inter.skillGain.skill] = Math.min(
              10,
              sim.skills[inter.skillGain.skill] + inter.skillGain.amount * progressRatio * skillMult
            );
            const nextFloor = Math.floor(sim.skills[inter.skillGain.skill]);
            if (nextFloor > prevFloor) {
              events.push('success');
              popups.push({
                id: `p_skill_${Date.now()}_${sim.id}`,
                x: sim.x,
                y: sim.y,
                text: `Навык ${nextFloor} ур.!`,
                color: '#2563EB',
                createdAt: Date.now(),
              });
            }
          }
        }
      }

      if (sim.actionTimer >= sim.actionDuration) {
        // Completion rewards (e.g., painting sold or freelance income)
        if (sim.targetObjectId && sim.activeInteractionId) {
          const obj = state.furniture.find((f) => f.id === sim.targetObjectId);
          const cat = obj ? FURNITURE_BY_ID[obj.typeId] : undefined;
          const inter = cat?.interactions.find((it) => it.id === sim.activeInteractionId);
          if (inter?.moneyDelta && inter.moneyDelta > 0) {
            let earned = inter.moneyDelta;
            if (inter.id === 'paint_canvas') {
              earned = Math.round(
                inter.moneyDelta + sim.skills.creativity * 22 + (sim.traits.includes('creative') ? 25 : 0)
              );
            }
            nextFunds += earned;
            events.push('cash');
            popups.push({
              id: `p_earn_${Date.now()}_${sim.id}`,
              x: sim.x,
              y: sim.y,
              text: `+§${earned}`,
              color: '#10B981',
              createdAt: Date.now(),
            });
          }
        }

        sim.action = 'idle';
        sim.actionLabel = 'Свободен';
        sim.actionTimer = 0;
        sim.actionDuration = 0;
        sim.targetObjectId = undefined;
        sim.targetSimId = undefined;
        sim.activeInteractionId = undefined;
        sim.thoughtEmoji = '';
      }
    }
  }

  return {
    state: {
      ...state,
      day: nextDay,
      minuteOfDay: nextMinute,
      funds: nextFunds,
      sims: workingSims,
    },
    popups,
    notifications,
    openWardrobeForSimId,
    events,
  };
}
