import { notify } from './notify.ts'

Deno.serve((request) => notify(request, Deno.env.get.bind(Deno.env)))
