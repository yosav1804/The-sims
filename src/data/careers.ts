import { CareerId, SkillKey } from '../types/game';

export interface CareerLevelInfo {
  level: number;
  title: string;
  dailyPay: number;
  requiredSkillLevel: number;
}

export interface CareerDefinition {
  id: CareerId;
  name: string;
  description: string;
  startHour: number;
  endHour: number;
  primarySkill: SkillKey;
  levels: CareerLevelInfo[];
}

export const CAREERS: Record<CareerId, CareerDefinition> = {
  unemployed: {
    id: 'unemployed',
    name: 'Свободный художник',
    description: 'Нет постоянного графика — зарабатывайте картинами и фрилансом.',
    startHour: 0,
    endHour: 0,
    primarySkill: 'creativity',
    levels: [{ level: 1, title: 'Безработный', dailyPay: 0, requiredSkillLevel: 0 }],
  },
  barista: {
    id: 'barista',
    name: 'Кофейня «Утро»',
    description: 'Бодрый утренний график и дружная атмосфера.',
    startHour: 8,
    endHour: 14,
    primarySkill: 'charisma',
    levels: [
      { level: 1, title: 'Стажёр-бариста', dailyPay: 130, requiredSkillLevel: 0 },
      { level: 2, title: 'Старший бариста', dailyPay: 190, requiredSkillLevel: 2 },
      { level: 3, title: 'Шеф-обжарщик', dailyPay: 260, requiredSkillLevel: 4 },
      { level: 4, title: 'Управляющий кофейней', dailyPay: 350, requiredSkillLevel: 6 },
    ],
  },
  chef: {
    id: 'chef',
    name: 'Ресторан «Бистро»',
    description: 'Развивайте кулинарию и поднимайтесь к звёздам высокой кухни.',
    startHour: 11,
    endHour: 18,
    primarySkill: 'cooking',
    levels: [
      { level: 1, title: 'Помощник на кухне', dailyPay: 160, requiredSkillLevel: 0 },
      { level: 2, title: 'Линейный повар', dailyPay: 235, requiredSkillLevel: 2 },
      { level: 3, title: 'Су-шеф', dailyPay: 340, requiredSkillLevel: 4 },
      { level: 4, title: 'Шеф-повар', dailyPay: 490, requiredSkillLevel: 7 },
    ],
  },
  designer: {
    id: 'designer',
    name: 'Студия интерьеров',
    description: 'Творческая работа с фокусом на стиль и креативность.',
    startHour: 10,
    endHour: 17,
    primarySkill: 'creativity',
    levels: [
      { level: 1, title: 'Младший дизайнер', dailyPay: 185, requiredSkillLevel: 0 },
      { level: 2, title: 'Визуализатор', dailyPay: 265, requiredSkillLevel: 2 },
      { level: 3, title: 'Ведущий дизайнер', dailyPay: 380, requiredSkillLevel: 5 },
      { level: 4, title: 'Арт-директор', dailyPay: 530, requiredSkillLevel: 7 },
    ],
  },
  developer: {
    id: 'developer',
    name: 'IT-компания «Пиксель»',
    description: 'Высокие зарплаты для тех, кто качает логику.',
    startHour: 9,
    endHour: 17,
    primarySkill: 'logic',
    levels: [
      { level: 1, title: 'Junior-разработчик', dailyPay: 220, requiredSkillLevel: 0 },
      { level: 2, title: 'Middle-инженер', dailyPay: 330, requiredSkillLevel: 2 },
      { level: 3, title: 'Senior-архитектор', dailyPay: 470, requiredSkillLevel: 5 },
      { level: 4, title: 'Технический директор', dailyPay: 660, requiredSkillLevel: 8 },
    ],
  },
  doctor: {
    id: 'doctor',
    name: 'Городская клиника',
    description: 'Благородная профессия с отличным доходом и ростом.',
    startHour: 8,
    endHour: 16,
    primarySkill: 'logic',
    levels: [
      { level: 1, title: 'Интерн', dailyPay: 240, requiredSkillLevel: 1 },
      { level: 2, title: 'Терапевт', dailyPay: 350, requiredSkillLevel: 3 },
      { level: 3, title: 'Ведущий хирург', dailyPay: 510, requiredSkillLevel: 6 },
      { level: 4, title: 'Главный врач', dailyPay: 720, requiredSkillLevel: 8 },
    ],
  },
};

export const CAREER_LIST = Object.values(CAREERS);
