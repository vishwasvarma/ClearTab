import { Router } from 'express';
import {
  createExpense,
  getBalances,
  getExpenses,
} from '../controllers/expenseController.js';
import {
  addMember,
  createGroup,
  deleteGroup,
  getGroup,
  getGroups,
  removeMember,
} from '../controllers/groupController.js';
import protect from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);

router.get('/', getGroups);
router.post('/', createGroup);
router.get('/:id', getGroup);
router.post('/:id/members', addMember);
router.delete('/:id/members/:email', removeMember);
router.delete('/:id', deleteGroup);
router.get('/:id/expenses', getExpenses);
router.post('/:id/expenses', createExpense);
router.get('/:id/balances', getBalances);

export default router;
