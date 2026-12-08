import type { Resource } from "../schemas/simulation";

export function infrastructure(resources: Resource[]) {
  return resources.reduce((total, resource) => total + resource.count * resource.monthly, 0);
}
