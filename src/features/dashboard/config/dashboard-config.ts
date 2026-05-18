import { User03Icon, LockedIcon, ProjectorIcon, Building03Icon } from '@hugeicons/core-free-icons'

export const dashboardConfig = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Usuarios",
      url: "#",
      icon: User03Icon,
      isActive: true,
      items: [
        {
          title: "Crear",
          url: "#",
        },
        {
          title: "Ver Usuarios",
          url: "#",
        },
      ],
    },
    {
      title: "Roles y permisos",
      url: "#",
      icon: LockedIcon,
    },
  ],
  projects: [
    {
      name: "Proyecto",
      url: "#",
      icon: ProjectorIcon,
    },
  ],
}

export const businessList = [
  {
    name: "Opción 1",
    logo: Building03Icon,
    plan: "Free",
  },
  {
    name: "Opción 2",
    logo: Building03Icon,
    plan: "Premium",
  },
]