export interface Msg {
    id: number;
    type: 'info' | 'warning' | 'danger' | 'success';
    title: string;
    message: string;
    icon?: string,
}