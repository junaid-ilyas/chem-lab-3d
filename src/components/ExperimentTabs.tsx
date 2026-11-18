import React from 'react';
import { Link } from 'react-router-dom';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { ExperimentType } from '../types/lab';

interface ExperimentTabsProps {
  activeExperiment: ExperimentType;
  onSelectExperiment: (experiment: ExperimentType) => void;
}

export const ExperimentTabs: React.FC<ExperimentTabsProps> = ({
  activeExperiment,
  onSelectExperiment,
}) => {
  return (
    <nav
      aria-label="Chemistry experiments"
      className="h-10 border-b border-[#cdc7b5] px-4 flex items-center bg-[#eae5d8] shrink-0 text-xs font-mono overflow-x-auto"
    >
      {EXPERIMENT_CATALOG.map((tab) => (
        <Link
          key={tab.id}
          to={tab.route}
          aria-current={activeExperiment === tab.id ? 'page' : undefined}
          onClick={() => onSelectExperiment(tab.id)}
          className={`h-full px-5 flex items-center border-r border-[#cdc7b5] whitespace-nowrap transition-colors ${
            activeExperiment === tab.id
              ? 'bg-[#141416] text-white font-bold'
              : 'hover:bg-[#ded8c7] text-neutral-700'
          }`}
        >
          {tab.shortTitle}
        </Link>
      ))}
    </nav>
  );
};
