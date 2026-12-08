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
    readonly settings: string;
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
    readonly settlementTitle: string;
    readonly sharedPool: string;
    readonly sharedResponsibility: string;
    readonly directExpenses: string;
    readonly totalResponsibility: string;
    readonly rule503020Title: string;
    readonly targetLabel: string;
    readonly cashflowTrendTitle: string;
  };
  readonly transactions: {
    readonly addTitle: string;
    readonly description: string;
    readonly descriptionPlaceholder: string;
    readonly amount: string;
    readonly type: string;
    readonly expense: string;
    readonly income: string;
    readonly category: string;
    readonly owner: string;
    readonly date: string;
    readonly installments: string;
    readonly saveButton: string;
    readonly saving: string;
    readonly invalidAmount: string;
    readonly filterAllOwners: string;
    readonly filterAllCategories: string;
    readonly emptyList: string;
    readonly deleteButton: string;
    readonly editTitle: string;
    readonly editButton: string;
    readonly updateButton: string;
    readonly cancelEditButton: string;
    readonly searchPlaceholder: string;
    readonly recurringTitle: string;
    readonly recurringSubtitle: string;
    readonly recurringDayLabel: string;
    readonly addRecurringButton: string;
    readonly applyRecurringButton: string;
    readonly recurringEmpty: string;
    readonly recurringAppliedNotice: string;
    readonly exportCsvButton: string;
    readonly exportCsvSuccess: string;
    readonly importStatementButton: string;
    readonly importModalTitle: string;
    readonly importNewBadge: string;
    readonly importDuplicateBadge: string;
    readonly importInstallmentDupBadge: string;
    readonly importEmpty: string;
    readonly importConfirmButton: string;
    readonly importSuccessNotice: string;
  };
  readonly budgets: {
    readonly title: string;
    readonly subtitle: string;
    readonly totalPlanned: string;
    readonly totalActual: string;
    readonly totalRemaining: string;
    readonly category: string;
    readonly actualSpent: string;
    readonly plannedLimit: string;
    readonly status: string;
    readonly saveButton: string;
    readonly saving: string;
    readonly saved: string;
    readonly invalidAmount: string;
    readonly notSet: string;
    readonly copyPrevButton: string;
    readonly copiedNotice: string;
    readonly noPrevBudgets: string;
    readonly buckets: {
      readonly needs: string;
      readonly wants: string;
      readonly savings: string;
    };
  };
  readonly debts: {
    readonly totalRemaining: string;
    readonly totalMinimum: string;
    readonly activeCount: string;
    readonly listTitle: string;
    readonly emptyList: string;
    readonly creditor: string;
    readonly remaining: string;
    readonly interestRate: string;
    readonly minPayment: string;
    readonly dueDay: string;
    readonly statusActive: string;
    readonly statusPaidOff: string;
    readonly simulatorTitle: string;
    readonly simulatorSubtitle: string;
    readonly monthlyBudget: string;
    readonly simulateButton: string;
    readonly simulating: string;
    readonly invalidBudget: string;
    readonly snowball: string;
    readonly snowballDesc: string;
    readonly avalanche: string;
    readonly avalancheDesc: string;
    readonly monthsToPayoff: string;
    readonly totalInterest: string;
    readonly totalPaid: string;
    readonly payoffOrder: string;
    readonly interestSaved: string;
    readonly addTitle: string;
    readonly nameLabel: string;
    readonly namePlaceholder: string;
    readonly creditorPlaceholder: string;
    readonly totalLabel: string;
    readonly remainingLabel: string;
    readonly interestPercentLabel: string;
    readonly minPaymentLabel: string;
    readonly dueDayLabel: string;
    readonly addButton: string;
    readonly saving: string;
    readonly paymentPlaceholder: string;
    readonly payButton: string;
    readonly deleteButton: string;
    readonly invalidValues: string;
  };
  readonly goals: {
    readonly totalTarget: string;
    readonly totalSaved: string;
    readonly totalRemaining: string;
    readonly listTitle: string;
    readonly emptyList: string;
    readonly targetMonth: string;
    readonly noTargetMonth: string;
    readonly savedOf: string;
    readonly completed: string;
    readonly planned: string;
    readonly priorities: {
      readonly high: string;
      readonly medium: string;
      readonly low: string;
    };
    readonly addTitle: string;
    readonly titleLabel: string;
    readonly titlePlaceholder: string;
    readonly targetLabel: string;
    readonly savedLabel: string;
    readonly priorityLabel: string;
    readonly targetMonthLabel: string;
    readonly addButton: string;
    readonly saving: string;
    readonly contributePlaceholder: string;
    readonly contributeButton: string;
    readonly deleteButton: string;
    readonly invalidValues: string;
  };
  readonly settings: {
    readonly title: string;
    readonly subtitle: string;
    readonly profilesTitle: string;
    readonly profilesSubtitle: string;
    readonly nameLabel: string;
    readonly splitLabel: string;
    readonly saveButton: string;
    readonly saving: string;
    readonly saved: string;
    readonly invalidSplit: string;
    readonly dataTitle: string;
    readonly dataSubtitle: string;
    readonly clearButton: string;
    readonly confirmClearButton: string;
    readonly cancelButton: string;
    readonly clearSuccess: string;
    readonly seedButton: string;
    readonly seedSuccess: string;
    readonly envHint: string;
    readonly categoriesTitle: string;
    readonly categoriesSubtitle: string;
    readonly categoryNameLabel: string;
    readonly categoryNamePlaceholder: string;
    readonly categoryTypeLabel: string;
    readonly categoryBucketLabel: string;
    readonly categoryColorLabel: string;
    readonly addCategoryButton: string;
    readonly deleteCategoryButton: string;
    readonly exportBackupButton: string;
    readonly importBackupButton: string;
    readonly exportBackupSuccess: string;
    readonly importBackupSuccess: string;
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
      settings: 'Settings',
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
      settlementTitle: 'Couple Monthly Split & Responsibility',
      sharedPool: 'Shared Expenses Pool',
      sharedResponsibility: 'Share of Shared',
      directExpenses: 'Direct Expenses',
      totalResponsibility: 'Total Responsibility',
      rule503020Title: '50 / 30 / 20 Rule Breakdown',
      targetLabel: 'Target',
      cashflowTrendTitle: '6-Month Income vs. Expenses Trend',
    },
    transactions: {
      addTitle: 'Add Transaction',
      description: 'Description',
      descriptionPlaceholder: 'e.g., Supermarket, Electricity, Salary',
      amount: 'Amount (R$)',
      type: 'Type',
      expense: 'Expense',
      income: 'Income',
      category: 'Category',
      owner: 'Owner',
      date: 'Date',
      installments: 'Installments (1x–24x)',
      saveButton: 'Save Transaction',
      saving: 'Saving...',
      invalidAmount: 'Enter a valid positive amount (e.g., 125.50 or 125,50).',
      filterAllOwners: 'All owners',
      filterAllCategories: 'All categories',
      emptyList: 'No transactions match the current filter for this month.',
      deleteButton: 'Delete',
      editTitle: 'Edit Transaction',
      editButton: 'Edit',
      updateButton: 'Update Transaction',
      cancelEditButton: 'Cancel',
      searchPlaceholder: 'Search description...',
      recurringTitle: 'Recurring Monthly Bills & Income',
      recurringSubtitle:
        'Save fixed monthly items (rent, internet, salary) and apply them to any month in one click.',
      recurringDayLabel: 'Day (1–28)',
      addRecurringButton: 'Save Recurring',
      applyRecurringButton: 'Apply to Month',
      recurringEmpty: 'No recurring templates yet.',
      recurringAppliedNotice: 'Applied recurring entries to this month',
      exportCsvButton: 'Export CSV',
      exportCsvSuccess: 'CSV exported to',
      importStatementButton: 'Import Statement (PDF / CSV)',
      importModalTitle: 'Review Bank Statement Import',
      importNewBadge: 'New',
      importDuplicateBadge: 'Duplicate',
      importInstallmentDupBadge: 'Installment Exists',
      importEmpty: 'No transaction lines were recognized in this file.',
      importConfirmButton: 'Import Selected',
      importSuccessNotice: 'Imported transactions from bank statement',
    },
    budgets: {
      title: 'Monthly Category Budgets',
      subtitle: 'Set or adjust planned spending limits for each expense category.',
      totalPlanned: 'Total Planned',
      totalActual: 'Total Spent',
      totalRemaining: 'Remaining Budget',
      category: 'Category',
      actualSpent: 'Actual Spent',
      plannedLimit: 'Planned Limit (R$)',
      status: 'Status',
      saveButton: 'Save',
      saving: 'Saving...',
      saved: 'Saved',
      invalidAmount: 'Enter a valid non-negative amount (e.g., 800.00 or 800,00).',
      notSet: 'No limit set',
      copyPrevButton: 'Copy Previous Month',
      copiedNotice: 'Copied category budgets from previous month',
      noPrevBudgets: 'No budgets found in the previous month to copy.',
      buckets: {
        needs: 'Needs',
        wants: 'Wants',
        savings: 'Savings',
      },
    },
    debts: {
      totalRemaining: 'Total Remaining Debt',
      totalMinimum: 'Minimum Monthly Payments',
      activeCount: 'Active Debts',
      listTitle: 'Pending Debts',
      emptyList: 'No debts recorded.',
      creditor: 'Creditor',
      remaining: 'Remaining',
      interestRate: 'Monthly Interest',
      minPayment: 'Min. Payment',
      dueDay: 'Due Day',
      statusActive: 'Active',
      statusPaidOff: 'Paid off',
      simulatorTitle: 'Payoff Strategy Simulator (Snowball vs. Avalanche)',
      simulatorSubtitle:
        'Enter a monthly debt budget to compare payoff timelines and total interest.',
      monthlyBudget: 'Monthly Debt Budget (R$)',
      simulateButton: 'Compare Strategies',
      simulating: 'Simulating...',
      invalidBudget: 'Enter a valid positive monthly budget (e.g., 1200.00 or 1200,00).',
      snowball: 'Snowball',
      snowballDesc: 'Smallest balance first for quick wins',
      avalanche: 'Avalanche',
      avalancheDesc: 'Highest interest rate first to minimize interest',
      monthsToPayoff: 'Months to Payoff',
      totalInterest: 'Total Interest Paid',
      totalPaid: 'Total Paid',
      payoffOrder: 'Payoff Order',
      interestSaved: 'Avalanche saves in interest',
      addTitle: 'Add New Debt',
      nameLabel: 'Debt Name',
      namePlaceholder: 'e.g., Credit Card, Car Loan',
      creditorPlaceholder: 'e.g., Nubank, Itaú',
      totalLabel: 'Original Total (R$)',
      remainingLabel: 'Remaining Balance (R$)',
      interestPercentLabel: 'Monthly Interest (%)',
      minPaymentLabel: 'Min. Monthly Payment (R$)',
      dueDayLabel: 'Due Day (1–31)',
      addButton: 'Add Debt',
      saving: 'Saving...',
      paymentPlaceholder: 'Payment (R$)',
      payButton: 'Pay',
      deleteButton: 'Delete',
      invalidValues:
        'Please enter valid positive amounts, non-negative interest %, and due day 1–31.',
    },
    goals: {
      totalTarget: 'Total Goal Target',
      totalSaved: 'Total Saved',
      totalRemaining: 'Still Needed',
      listTitle: 'Couple Goals & Wishlist',
      emptyList: 'No goals recorded yet.',
      targetMonth: 'Target',
      noTargetMonth: 'Flexible date',
      savedOf: 'of',
      completed: 'Completed',
      planned: 'In progress',
      priorities: {
        high: 'High priority',
        medium: 'Medium priority',
        low: 'Low priority',
      },
      addTitle: 'Add New Goal or Wishlist Item',
      titleLabel: 'Goal Title',
      titlePlaceholder: 'e.g., Japan Trip, Emergency Fund',
      targetLabel: 'Target Amount (R$)',
      savedLabel: 'Already Saved (R$)',
      priorityLabel: 'Priority',
      targetMonthLabel: 'Target Month (optional)',
      addButton: 'Add Goal',
      saving: 'Saving...',
      contributePlaceholder: 'Add (R$)',
      contributeButton: 'Add Savings',
      deleteButton: 'Delete',
      invalidValues: 'Enter a valid positive target amount and non-negative saved amount.',
    },
    settings: {
      title: 'Household Settings',
      subtitle: 'Personalize partner profiles, shared split ratio, and local database data.',
      profilesTitle: 'Partner & Shared Profiles',
      profilesSubtitle: 'Rename partners or adjust the default shared split percentage (1–99%).',
      nameLabel: 'Display Name',
      splitLabel: 'Partner A Share (%)',
      saveButton: 'Save',
      saving: 'Saving...',
      saved: 'Saved',
      invalidSplit: 'Shared split percentage must be a whole number between 1 and 99.',
      dataTitle: 'Local Database Management',
      dataSubtitle:
        'Start fresh by removing fictitious demo entries, or reload demo data for testing.',
      clearButton: 'Clear All Ledger Entries (Start Fresh)',
      confirmClearButton: 'Confirm Clear (Keep Owners & Categories)',
      cancelButton: 'Cancel',
      clearSuccess: 'All transactions, budgets, debts, and goals were cleared.',
      seedButton: 'Load Fictitious Demo Data',
      seedSuccess: 'Fictitious demo data loaded.',
      envHint:
        'Tip: You can also configure startup defaults using a local .env file (see .env.example).',
      categoriesTitle: 'Categories',
      categoriesSubtitle:
        'Add custom income or expense categories, or delete categories not linked to transactions/budgets.',
      categoryNameLabel: 'Category Name',
      categoryNamePlaceholder: 'e.g., Pets, Health, Investments',
      categoryTypeLabel: 'Type',
      categoryBucketLabel: 'Budget Bucket',
      categoryColorLabel: 'Color',
      addCategoryButton: 'Add Category',
      deleteCategoryButton: 'Delete',
      exportBackupButton: 'Export JSON Backup',
      importBackupButton: 'Restore JSON Backup',
      exportBackupSuccess: 'Backup saved to',
      importBackupSuccess: 'Backup restored successfully.',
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
      settings: 'Configurações',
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
      settlementTitle: 'Divisão Mensal do Casal',
      sharedPool: 'Total de Despesas Compartilhadas',
      sharedResponsibility: 'Parte Compartilhada',
      directExpenses: 'Despesas Individuais',
      totalResponsibility: 'Total de Responsabilidade',
      rule503020Title: 'Regra 50 / 30 / 20',
      targetLabel: 'Meta',
      cashflowTrendTitle: 'Tendência de 6 Meses (Receitas vs. Despesas)',
    },
    transactions: {
      addTitle: 'Nova Transação',
      description: 'Descrição',
      descriptionPlaceholder: 'ex.: Supermercado, Luz, Salário',
      amount: 'Valor (R$)',
      type: 'Tipo',
      expense: 'Despesa',
      income: 'Receita',
      category: 'Categoria',
      owner: 'Responsável',
      date: 'Data',
      installments: 'Parcelas (1x–24x)',
      saveButton: 'Salvar Transação',
      saving: 'Salvando...',
      invalidAmount: 'Digite um valor positivo válido (ex.: 125,50 ou 125.50).',
      filterAllOwners: 'Todos os responsáveis',
      filterAllCategories: 'Todas as categorias',
      emptyList: 'Nenhuma transação encontrada para este mês/filtro.',
      deleteButton: 'Excluir',
      editTitle: 'Editar Transação',
      editButton: 'Editar',
      updateButton: 'Atualizar Transação',
      cancelEditButton: 'Cancelar',
      searchPlaceholder: 'Buscar por descrição...',
      recurringTitle: 'Contas e Receitas Recorrentes',
      recurringSubtitle:
        'Salve itens fixos mensais (aluguel, internet, salário) e lance no mês selecionado com um clique.',
      recurringDayLabel: 'Dia (1–28)',
      addRecurringButton: 'Salvar Recorrente',
      applyRecurringButton: 'Aplicar ao Mês',
      recurringEmpty: 'Nenhum modelo recorrente salvo ainda.',
      recurringAppliedNotice: 'Lançamentos recorrentes aplicados a este mês',
      exportCsvButton: 'Exportar CSV',
      exportCsvSuccess: 'CSV exportado para',
      importStatementButton: 'Importar Extrato (PDF / CSV)',
      importModalTitle: 'Revisar Importação do Extrato',
      importNewBadge: 'Novo',
      importDuplicateBadge: 'Duplicado',
      importInstallmentDupBadge: 'Parcela já lançada',
      importEmpty: 'Nenhuma transação foi reconhecida neste arquivo.',
      importConfirmButton: 'Importar Selecionados',
      importSuccessNotice: 'Transações importadas do extrato bancário',
    },
    budgets: {
      title: 'Orçamento Mensal por Categoria',
      subtitle: 'Defina ou ajuste os limites planejados para cada categoria de despesa.',
      totalPlanned: 'Total Planejado',
      totalActual: 'Total Gasto',
      totalRemaining: 'Saldo do Orçamento',
      category: 'Categoria',
      actualSpent: 'Gasto Atual',
      plannedLimit: 'Limite Planejado (R$)',
      status: 'Situação',
      saveButton: 'Salvar',
      saving: 'Salvando...',
      saved: 'Salvo',
      invalidAmount: 'Digite um valor válido maior ou igual a zero (ex.: 800,00 ou 800.00).',
      notSet: 'Sem limite',
      copyPrevButton: 'Copiar Mês Anterior',
      copiedNotice: 'Orçamentos copiados do mês anterior',
      noPrevBudgets: 'Nenhum orçamento encontrado no mês anterior para copiar.',
      buckets: {
        needs: 'Essencial',
        wants: 'Desejos',
        savings: 'Poupança',
      },
    },
    debts: {
      totalRemaining: 'Saldo Devedor Total',
      totalMinimum: 'Pagamentos Mínimos Mensais',
      activeCount: 'Dívidas Ativas',
      listTitle: 'Dívidas Pendentes',
      emptyList: 'Nenhuma dívida registrada.',
      creditor: 'Credor',
      remaining: 'Restante',
      interestRate: 'Juros Mensais',
      minPayment: 'Pagamento Mín.',
      dueDay: 'Dia de Venc.',
      statusActive: 'Ativa',
      statusPaidOff: 'Quitada',
      simulatorTitle: 'Simulador de Quitação (Bola de Neve vs. Avalanche)',
      simulatorSubtitle:
        'Informe um orçamento mensal para dívidas e compare prazos e juros totais.',
      monthlyBudget: 'Orçamento Mensal para Dívidas (R$)',
      simulateButton: 'Comparar Estratégias',
      simulating: 'Simulando...',
      invalidBudget: 'Digite um valor mensal positivo válido (ex.: 1200,00 ou 1200.00).',
      snowball: 'Bola de Neve',
      snowballDesc: 'Menor saldo primeiro para ganhos rápidos',
      avalanche: 'Avalanche',
      avalancheDesc: 'Maior taxa de juros primeiro para pagar menos juros',
      monthsToPayoff: 'Meses até Quitar',
      totalInterest: 'Total de Juros',
      totalPaid: 'Total Pago',
      payoffOrder: 'Ordem de Quitação',
      interestSaved: 'Avalanche economiza em juros',
      addTitle: 'Nova Dívida',
      nameLabel: 'Nome da Dívida',
      namePlaceholder: 'ex.: Cartão de Crédito, Financiamento',
      creditorPlaceholder: 'ex.: Nubank, Itaú',
      totalLabel: 'Valor Original (R$)',
      remainingLabel: 'Saldo Restante (R$)',
      interestPercentLabel: 'Juros Mensais (%)',
      minPaymentLabel: 'Pagamento Mínimo (R$)',
      dueDayLabel: 'Dia de Vencimento (1–31)',
      addButton: 'Adicionar Dívida',
      saving: 'Salvando...',
      paymentPlaceholder: 'Pagamento (R$)',
      payButton: 'Pagar',
      deleteButton: 'Excluir',
      invalidValues:
        'Digite valores positivos válidos, juros mensais >= 0% e dia de vencimento entre 1 e 31.',
    },
    goals: {
      totalTarget: 'Meta Total',
      totalSaved: 'Total Guardado',
      totalRemaining: 'Falta Guardar',
      listTitle: 'Metas e Lista de Desejos do Casal',
      emptyList: 'Nenhuma meta registrada ainda.',
      targetMonth: 'Alvo',
      noTargetMonth: 'Data flexível',
      savedOf: 'de',
      completed: 'Concluída',
      planned: 'Em andamento',
      priorities: {
        high: 'Alta prioridade',
        medium: 'Média prioridade',
        low: 'Baixa prioridade',
      },
      addTitle: 'Nova Meta ou Item de Desejo',
      titleLabel: 'Título da Meta',
      titlePlaceholder: 'ex.: Viagem ao Japão, Reserva de Emergência',
      targetLabel: 'Valor Alvo (R$)',
      savedLabel: 'Já Guardado (R$)',
      priorityLabel: 'Prioridade',
      targetMonthLabel: 'Mês Alvo (opcional)',
      addButton: 'Adicionar Meta',
      saving: 'Salvando...',
      contributePlaceholder: 'Aporte (R$)',
      contributeButton: 'Adicionar',
      deleteButton: 'Excluir',
      invalidValues:
        'Digite um valor alvo positivo válido e um valor guardado maior ou igual a zero.',
    },
    settings: {
      title: 'Configurações da Casa',
      subtitle: 'Personalize os nomes do casal, a divisão padrão e os dados do banco local.',
      profilesTitle: 'Perfis do Casal e Compartilhado',
      profilesSubtitle:
        'Renomeie os parceiros ou ajuste a porcentagem padrão da divisão compartilhada (1–99%).',
      nameLabel: 'Nome de Exibição',
      splitLabel: 'Parte do Parceiro A (%)',
      saveButton: 'Salvar',
      saving: 'Salvando...',
      saved: 'Salvo',
      invalidSplit: 'A porcentagem compartilhada deve ser um número inteiro entre 1 e 99.',
      dataTitle: 'Gerenciamento do Banco Local',
      dataSubtitle:
        'Comece do zero removendo os dados fictícios de demonstração ou recarregue o demo para testes.',
      clearButton: 'Limpar Lançamentos (Começar do Zero)',
      confirmClearButton: 'Confirmar Limpeza (Manter Perfis e Categorias)',
      cancelButton: 'Cancelar',
      clearSuccess: 'Todas as transações, orçamentos, dívidas e metas foram limpos.',
      seedButton: 'Carregar Dados Fictícios de Demo',
      seedSuccess: 'Dados fictícios de demonstração carregados.',
      envHint:
        'Dica: você também pode definir padrões iniciais via arquivo .env local (veja .env.example).',
      categoriesTitle: 'Categorias',
      categoriesSubtitle:
        'Adicione categorias personalizadas de receita ou despesa, ou exclua categorias sem lançamentos/orçamentos.',
      categoryNameLabel: 'Nome da Categoria',
      categoryNamePlaceholder: 'ex.: Pets, Saúde, Investimentos',
      categoryTypeLabel: 'Tipo',
      categoryBucketLabel: 'Grupo (50/30/20)',
      categoryColorLabel: 'Cor',
      addCategoryButton: 'Adicionar Categoria',
      deleteCategoryButton: 'Excluir',
      exportBackupButton: 'Exportar Backup JSON',
      importBackupButton: 'Restaurar Backup JSON',
      exportBackupSuccess: 'Backup salvo em',
      importBackupSuccess: 'Backup restaurado com sucesso.',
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

// Built-in seeded category labels translated for PT-BR UI display (custom categories keep their saved name).
const DEFAULT_CATEGORY_PT_BR: Record<string, string> = {
  'cat-salary': 'Salário',
  'cat-housing': 'Moradia e Contas',
  'cat-groceries': 'Supermercado',
  'cat-dining': 'Lazer e Restaurantes',
  'cat-home': 'Casa e Eletrônicos',
  'cat-emergency': 'Reserva de Emergência',
};

// Default seeded owner labels translated for PT-BR only if the user hasn't renamed them.
const DEFAULT_OWNER_PT_BR: Record<string, string> = {
  'Partner A': 'Parceiro A',
  'Partner B': 'Parceiro B',
  'Shared (50/50)': 'Compartilhado (50/50)',
};

/** Returns the localized display label for a category, falling back to its stored name. */
export function getCategoryDisplayName(
  category: { readonly id: string; readonly name: string },
  language: Language,
): string {
  if (language === 'pt-BR' && DEFAULT_CATEGORY_PT_BR[category.id]) {
    return DEFAULT_CATEGORY_PT_BR[category.id] ?? category.name;
  }
  return category.name;
}

/** Returns the localized display label for default seeded owners while preserving custom names. */
export function getOwnerDisplayName(
  owner: { readonly id: string; readonly name: string },
  language: Language,
): string {
  if (language === 'pt-BR' && DEFAULT_OWNER_PT_BR[owner.name]) {
    return DEFAULT_OWNER_PT_BR[owner.name] ?? owner.name;
  }
  return owner.name;
}

// Built-in demo debt labels translated for PT-BR UI display (custom debts keep their stored text).
const DEFAULT_DEBT_PT_BR: Record<string, { readonly name: string; readonly creditor: string }> = {
  'debt-demo-1': { name: 'Fatura do Cartão de Crédito', creditor: 'Banco Demo' },
  'debt-demo-2': { name: 'Financiamento do Carro', creditor: 'Financeira Auto' },
};

// Built-in demo goal titles translated for PT-BR UI display (custom goals keep their stored title).
const DEFAULT_GOAL_PT_BR: Record<string, string> = {
  'goal-demo-1': 'Viagem de Aniversário à Praia',
  'goal-demo-2': 'Máquina de Café Expresso (Desejo)',
};

/** Returns localized name/creditor for built-in demo debts while preserving custom debts. */
export function getDebtDisplayLabels(
  debt: { readonly id: string; readonly name: string; readonly creditor: string },
  language: Language,
): { readonly name: string; readonly creditor: string } {
  if (language === 'pt-BR' && DEFAULT_DEBT_PT_BR[debt.id]) {
    return DEFAULT_DEBT_PT_BR[debt.id] ?? { name: debt.name, creditor: debt.creditor };
  }
  return { name: debt.name, creditor: debt.creditor };
}

/** Returns localized title for built-in demo goals while preserving custom goals. */
export function getGoalDisplayTitle(
  goal: { readonly id: string; readonly title: string },
  language: Language,
): string {
  if (language === 'pt-BR' && DEFAULT_GOAL_PT_BR[goal.id]) {
    return DEFAULT_GOAL_PT_BR[goal.id] ?? goal.title;
  }
  return goal.title;
}
