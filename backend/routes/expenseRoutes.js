import { Router } from 'express';
import { deleteExpense, updateExpense } from '../controllers/expenseController.js';
import protect from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);

router.put('/:expenseId', updateExpense);
router.delete('/:expenseId', deleteExpense);

export default router;
