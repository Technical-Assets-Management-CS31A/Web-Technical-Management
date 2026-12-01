import { useAuditsViewModel } from "../model/audits-view-model";
import AuditsView from "./audits-view";

/** Route entry: connects the view model to the view. */
export default function AuditsScreen() {
  const vm = useAuditsViewModel();
  return <AuditsView {...vm} />;
}
