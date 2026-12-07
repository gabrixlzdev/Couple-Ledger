/**
 * Application Use Case: adds a single transaction or projects a multi-installment purchase.
 * Depends strictly inward on Domain entities, services, and repository interfaces.
 */
import { Transaction, type TransactionType } from '../../domain/entities/Transaction';
import { type IOwnerRepository } from '../../domain/repositories/IOwnerRepository';
import { type ITransactionRepository } from '../../domain/repositories/ITransactionRepository';
import { projectInstallments } from '../../domain/services/projectInstallments';
import { type Either, left, right } from '../../domain/shared/Either';
import { Money } from '../../domain/value-objects/Money';

export interface AddTransactionInput {
  readonly description: string;
  readonly amountCents: number;
  readonly type: TransactionType;
  readonly categoryId: string;
  readonly ownerId: string;
  readonly occurredOn: string; // YYYY-MM-DD
  readonly totalInstallments?: number; // Omit or 1 for single purchase; >= 2 for installments
}

export class AddTransaction {
  constructor(
    private readonly txRepo: ITransactionRepository,
    private readonly ownerRepo: IOwnerRepository,
    private readonly generateId: () => string,
  ) {}

  /**
   * Validates input, verifies owner existence, creates Transaction(s), and persists them.
   */
  async execute(input: AddTransactionInput): Promise<Either<string, Transaction[]>> {
    // 1. Validate amountCents into Money safely (avoid throwing out of a Use Case!):
    if (!Number.isSafeInteger(input.amountCents)) {
      return left('Amount in cents must be a safe integer');
    }
    const amount = Money.fromCents(input.amountCents);
    // 2. Verify owner exists:
    const owner = await this.ownerRepo.findById(input.ownerId.trim());
    if (!owner) {
      return left(`Owner not found: ${input.ownerId}`);
    }

    // 3. Branch on installment count:
    const totalInstallments = input.totalInstallments ?? 1;
    if (!Number.isInteger(totalInstallments) || totalInstallments < 1) {
      return left('Total installments must be an integer >= 1');
    }

    // 4. Single transaction path (totalInstallments === 1):
    if (totalInstallments === 1) {
      const txResult = Transaction.create({
        id: this.generateId(),
        description: input.description,
        amount,
        type: input.type,
        categoryId: input.categoryId,
        ownerId: owner.id,
        occurredOn: input.occurredOn,
      });
      if (txResult.isLeft()) {
        return left(txResult.value);
      }
      await this.txRepo.save(txResult.value);
      return right([txResult.value]);
    }

    // 5. Multi-installment path (totalInstallments >= 2):
    else {
      const groupId = this.generateId();
      const projected = projectInstallments({
        groupId,
        description: input.description,
        totalAmount: amount,
        totalInstallments,
        type: input.type,
        categoryId: input.categoryId,
        ownerId: owner.id,
        firstOccurredOn: input.occurredOn,
        generateId: () => this.generateId(),
      });
      if (projected.isLeft()) {
        return left(projected.value);
      } else {
        await this.txRepo.saveMany(projected.value);
        return right(projected.value);
      }
    }
  }
}
