<template>
    <div class="bg-base-300 min-h-screen flex justify-center items-center">
        <div class="card w-96 bg-base-100 shadow-xl">
            <VeeForm :validation-schema="loginSchema" @submit="login">
                <div class="card-body">
                    <h2 class="card-title">Sign in to your account</h2>
                    <div role="alert" class="alert" v-if="login_show_alert" :class="login_alert_variant">
                        <span>{{ login_alert_msg }}</span>
                    </div>
                    <label class="input input-bordered flex items-center gap-2">
                        <Icon name="ic:baseline-email" size="1.5em" />
                        <VeeField name="email" type="email" class="grow" placeholder="Email" />
                    </label>
                    <VeeErrorMessage name="email" class="text-red-600" />

                    <label class="input input-bordered flex items-center gap-2">
                        <Icon name="ic:baseline-key" size="1.5em" />
                        <VeeField name="password" type="password" class="grow" placeholder="password" />
                    </label>
                    <VeeErrorMessage name="password" class="text-red-600" />

                    <div class="card-actions justify-center">
                        <button class="btn btn-accent w-full" type="submit"
                            :disabled="login_in_submission">Submit</button>
                    </div>
                </div>
            </VeeForm>
        </div>
    </div>

</template>

<script setup>
definePageMeta({
    layout: 'login'
})

const { auth } = useSupabaseClient()
const router = useRouter()


const loginSchema = ref({
    email: 'required|email',
    password: 'required|min:8'
})

const login_in_submission = ref(false)
const login_show_alert = ref(false)
const login_alert_variant = ref('alert-info')
const login_alert_msg = ref('Please wait! We are logging you in..')

async function login(values) {
    login_show_alert.value = true
    login_in_submission.value = true

    const { error } = await auth.signInWithPassword({
        email: values.email,
        password: values.password,
    })
    if (error) {
        console.log(error)
        login_in_submission.value = false
        login_alert_variant.value = 'alert-error'
        login_alert_msg.value = 'Invalid login details.'
        return
    }
    
    login_alert_variant.value = 'alert-success'
    login_alert_msg.value = 'Success! You are now logged in!'
    router.push('/')

}

const user = useSupabaseUser()

watchEffect(() => {
    if (user.value) {
        router.push('/')
    }
})
</script>