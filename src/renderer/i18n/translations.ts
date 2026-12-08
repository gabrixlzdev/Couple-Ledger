/**
 * Lightweight EN / PT-BR UI translation dictionary for Couple Ledger.
 * Domain data and SQLite stay in English/ISO; only UI presentation switches here.
 */
import { type Language } from '../formatters';

export interface Translations {
  readonly appTitle: string;
  readonly appSubtitle: string;
  readonly nav: {
    readonly dashboard: string;
    readonly transactions: string;
    readonly budgets: string;
    readonly debts: string;
    readonly goals: string;
  };
  readonly topbar: {
    readonly monthLabel: string;
    readonly dateFormatLabel: string;
    readonly languageLabel: string;
  };
  readonly kpi: {
    readonly income: string;
    readonly expenses: string;
    readonly netBalance: string;
  };
  readonly dashboard: {
    readonly expensesByCategory: string;
    readonly expensesByOwner: string;
    readonly plannedVsActual: string;
    readonly noExpenses: string;
    readonly noBudgets: string;
    readonly planned: string;
    readonly actual: string;
    readonly overBudget: string;
    readonly remaining: string;
  };
  readonly status: {
    readonly loading: string;
    readonly browserPreview: string;
    readonly comingNext: string;
    readonly ownersLoaded: string;
    readonly sampleDate: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appTitle: 'Couple Ledger',
    appSubtitle: 'Household Finance',
    nav: {
      dashboard: 'Dashboard',
      transactions: 'Transactions',
      budgets: 'Monthly Plan',
      debts: 'Debts',
      goals: 'Goals & Wishlist',
    },
    topbar: {
      monthLabel: 'Month',
      dateFormatLabel: 'Date',
      languageLabel: 'Lang',
    },
    kpi: {
      income: 'Total Income',
      expenses: 'Total Expenses',
      netBalance: 'Net Balance',
    },
    dashboard: {
      expensesByCategory: 'Expenses by Category',
      expensesByOwner: 'Expenses by Owner',
      plannedVsActual: 'Planned vs. Actual Budgets',
      noExpenses: 'No expenses recorded for this month.',
      noBudgets: 'No category budgets configured for this month.',
      planned: 'Planned',
      actual: 'Actual',
      overBudget: 'Over budget',
      remaining: 'Remaining',
    },
    status: {
      loading: 'Loading monthly data from SQLite...',
      browserPreview: 'Browser Preview Mode — run `npm run dev` to connect SQLite via Electron.',
      comingNext: 'Interactive view coming in the next Phase 3 step.',
      ownersLoaded: 'Household profiles loaded',
      sampleDate: 'Sample date format',
    },
  },
  'pt-BR': {
    appTitle: 'Couple Ledger',
    appSubtitle: 'Finanças do Casal',
    nav: {
      dashboard: 'Painel',
      transactions: 'Transações',
      budgets: 'Plano Mensal',
      debts: 'Dívidas',
      goals: 'Metas e Desejos',
    },
    topbar: {
      monthLabel: 'Mês',
      dateFormatLabel: 'Data',
      languageLabel: 'Idioma',
    },
    kpi: {
      income: 'Receita Total',
      expenses: 'Despesas Totais',
      netBalance: 'Saldo Líquido',
    },
    dashboard: {
      expensesByCategory: 'Despesas por Categoria',
      expensesByOwner: 'Despesas por Responsável',
      plannedVsActual: 'Orçamento Planejado vs. Real',
      noExpenses: 'Nenhuma despesa registrada neste mês.',
      noBudgets: 'Nenhum orçamento configurado para este mês.',
      planned: 'Planejado',
      actual: 'Realizado',
      overBudget: 'Acima do limite',
      remaining: 'Restante',
    },
    status: {
      loading: 'Carregando dados mensais do SQLite...',
      browserPreview: 'Modo Navegador — execute `npm run dev` para conectar o SQLite via Electron.',
      comingNext: 'Tela interativa chegando no próximo passo da Fase 3.',
      ownersLoaded: 'Perfis da casa carregados',
      sampleDate: 'Exemplo de data',
    },
  },
};
