import { observer } from "mobx-react";
import { NodeClass as EKSNodeClass } from "../../api/nodeclass/nodeclass-v1";
import {
  ageColumn,
  type KindColumn,
  KindListPage,
  nameColumn,
  readyColumn,
  textColumn,
} from "../../components/KindListPage/KindListPage";
import { getEKSNodeClassStore } from "../../data/stores";
import { eksNodeClassColumnValues, eksNodeClassSortValues } from "./eksnodeclass-columns";

import type { Renderer } from "@freelensapp/extensions";

export interface EKSNodeClassesPageProps {
  extension: Renderer.LensExtension;
}

// The columns of `kubectl get nodeclasses.eks.amazonaws.com -o wide`, with Ready right before Age, last.
const columns: KindColumn<EKSNodeClass>[] = [
  nameColumn(),
  textColumn("role", "Role", (nodeClass) => eksNodeClassColumnValues(nodeClass).role, eksNodeClassSortValues.role),
  readyColumn((nodeClass) => eksNodeClassColumnValues(nodeClass).ready, eksNodeClassSortValues.ready),
  ageColumn(),
];

/** The EKS Node Classes page: the NodeClasses of `eks.amazonaws.com/v1`. An observer, which follows the CRD. */
export const EKSNodeClassesPage = observer((_props: EKSNodeClassesPageProps) => (
  <KindListPage
    title={EKSNodeClass.crd.title}
    plural={EKSNodeClass.crd.plural}
    store={getEKSNodeClassStore()}
    columns={columns}
  />
));
