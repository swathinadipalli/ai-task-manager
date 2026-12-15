import mongoose from 'mongoose';

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const STATUSES = ['todo', 'in_progress', 'done'];
export const CATEGORIES = ['work', 'personal', 'study', 'health', 'finance', 'other'];

// Subtasks are embedded: they are always read and written together with their
// parent task, never queried on their own, and a task has a small bounded number.
const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    // Every task belongs to exactly one user (1 User -> N Tasks).
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    status: { type: String, enum: STATUSES, default: 'todo' },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    dueDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    subtasks: { type: [subtaskSchema], default: [] },
    aiGenerated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Supports the dashboard's common query: "my tasks, filtered by status, sorted by due date".
taskSchema.index({ owner: 1, status: 1, dueDate: 1 });
// Full-text search over title and description.
taskSchema.index({ title: 'text', description: 'text' });

// Keep completedAt consistent with status no matter which code path changes it.
taskSchema.pre('save', function syncCompletedAt() {
  if (this.isModified('status')) {
    this.completedAt = this.status === 'done' ? (this.completedAt ?? new Date()) : null;
  }
});

taskSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    ret.subtasks = (ret.subtasks ?? []).map(({ _id, ...rest }) => ({ id: _id.toString(), ...rest }));
    return ret;
  },
});

export const Task = mongoose.model('Task', taskSchema);
