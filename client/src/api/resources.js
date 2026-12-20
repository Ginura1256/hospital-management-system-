import client from "./client";

// One factory per REST resource; all three endpoints share the same shape.
function createResourceApi(path) {
  return {
    list: (params) => client.get(path, { params }).then((r) => r.data),
    get: (id) => client.get(`${path}/${id}`).then((r) => r.data.data),
    create: (body) => client.post(path, body).then((r) => r.data.data),
    update: (id, body) => client.patch(`${path}/${id}`, body).then((r) => r.data.data),
    deactivate: (id) => client.delete(`${path}/${id}`).then((r) => r.data),
  };
}

export const departmentsApi = createResourceApi("/departments");
export const doctorsApi = createResourceApi("/doctors");
export const patientsApi = createResourceApi("/patients");
