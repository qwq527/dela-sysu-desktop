import { CircleCheckBig } from 'lucide-react';
import { defineView } from '../../../app/module';
import { markTodoRead, TodoView } from './TodoView';

export { TodoView, useTodoState } from './TodoView';
export { todoFinished } from '../contract';

export const todoView = defineView({
  pages: {
    todo: {
      component: TodoView,
      open: ({ todoId }) => {
        if (todoId) markTodoRead(todoId);
      },
    },
  },
  notices: {
    todo: { label: '待办', icon: CircleCheckBig },
    'todo-reminder': { label: '待办提醒', icon: CircleCheckBig },
  },
});


