import type { Rank } from "@/domain/curriculum/next-projects";

/**
 * Rangs du tronc commun du 42cursus, saisis à la main (l'API ne donne pas les
 * prérequis). Chaque option liste l'id actuel puis ses variantes (« 42next »,
 * « 42adv ») présentes dans le catalogue. À revérifier si le cursus change.
 */
export const COMMON_CORE_CHECKED_AT = "2026-12-07";

const one = (name: string, ...projectIds: number[]) => ({ options: [{ name, projectIds }] });
const choice = (...options: [string, ...number[]][]) => ({
  options: options.map(([name, ...projectIds]) => ({ name, projectIds })),
});

export const COMMON_CORE: Rank[] = [
  { rank: 0, steps: [one("Libft", 1314)] },
  {
    rank: 1,
    steps: [one("ft_printf", 1316), one("get_next_line", 1327), one("Born2beroot", 1994, 2686)],
  },
  {
    rank: 2,
    steps: [
      one("push_swap", 1471, 2687),
      choice(["pipex", 2004, 2723], ["minitalk", 2005, 2724]),
      choice(["so_long", 2009, 2722], ["FdF", 2008, 2720], ["fract-ol", 1476, 2721]),
      one("Exam Rank 02", 1320),
    ],
  },
  {
    rank: 3,
    steps: [one("minishell", 1331, 2727), one("Philosophers", 1334), one("Exam Rank 03", 1321)],
  },
  {
    rank: 4,
    steps: [
      choice(["cub3D", 1326, 2725], ["miniRT", 1315, 2726]),
      one("NetPractice", 2007),
      one("CPP Module 00", 1338),
      one("CPP Module 01", 1339),
      one("CPP Module 02", 1340),
      one("CPP Module 03", 1341),
      one("CPP Module 04", 1342),
      one("Exam Rank 04", 1322),
    ],
  },
  {
    rank: 5,
    steps: [
      one("Inception", 1983),
      choice(["webserv", 1332], ["ft_irc", 1336]),
      one("CPP Module 05", 1343),
      one("CPP Module 06", 1344),
      one("CPP Module 07", 1345),
      one("CPP Module 08", 1346),
      one("CPP Module 09", 2309),
      one("Exam Rank 05", 1323),
    ],
  },
  { rank: 6, steps: [one("ft_transcendence", 1337), one("Exam Rank 06", 1324)] },
];
