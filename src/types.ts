export type Equipe = 'A' | 'B';
export interface Salle {
  id: string;
  code: string;
  host_id: string;
  team_size: number;
  status: 'waiting' | 'ready';
}
export interface Participant {
  user_id: string;
  nickname: string;
  team: Equipe;
  ready: boolean;
}
