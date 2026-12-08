export interface Msg {
    type: 'info' | 'warning' | 'danger' | 'success';
    title: string;
    message: string;
    icon?: string,
}